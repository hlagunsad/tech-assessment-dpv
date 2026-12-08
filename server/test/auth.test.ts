import express from 'express'
import { errors } from 'jose'
import request from 'supertest'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { buildApp } from '../src/app.js'
import { requireAuth, requireRole } from '../src/auth/middleware.js'
import { createTokenVerifier, type VerifyToken } from '../src/auth/verify-token.js'
import { errorHandler } from '../src/http-errors.js'
import { ISSUER, hs256Token, makeKeys, signToken, tamperPayload, unsignedToken, type TestKeys } from './helpers/tokens.js'
import { unusedDb } from './helpers/unusedDb.js'

let keys: TestKeys
let attacker: TestKeys
let verifyToken: VerifyToken
let app: express.Express

beforeAll(async () => {
  keys = await makeKeys()
  attacker = await makeKeys() // same kid, different key
  verifyToken = createTokenVerifier({ issuer: ISSUER, jwks: keys.jwks })
  app = buildApp({ db: unusedDb, verifyToken })
})

const bearer = (token: string) => ({ Authorization: `Bearer ${token}` })
const viewer = () => signToken(keys.privateKey, { appRole: 'viewer', email: 'viewer@example.test' })
const admin = () => signToken(keys.privateKey, { appRole: 'admin', email: 'admin@example.test' })

function expectError(res: request.Response, status: number, code: string) {
  expect(res.status).toBe(status)
  expect(res.body.error.code).toBe(code)
  expect(typeof res.body.error.message).toBe('string')
}

describe('GET /api/me', () => {
  it('returns the email and role of a signed-in Viewer', async () => {
    const res = await request(app).get('/api/me').set(bearer(await viewer()))
    expect(res.status).toBe(200)
    expect(res.body).toEqual({ email: 'viewer@example.test', role: 'viewer' })
  })

  it('returns the email and role of a signed-in Admin', async () => {
    const res = await request(app).get('/api/me').set(bearer(await admin()))
    expect(res.status).toBe(200)
    expect(res.body).toEqual({ email: 'admin@example.test', role: 'admin' })
  })
})

describe('refuses with 401 when the sign-in is missing or not genuine', () => {
  it('no Authorization header, with a "not signed in" message', async () => {
    const res = await request(app).get('/api/me')
    expectError(res, 401, 'UNAUTHENTICATED')
    expect(res.body.error.message).toMatch(/not signed in/i)
  })

  it.each([
    ['a Basic header', 'Basic dXNlcjpwYXNz'],
    ['an empty Bearer', 'Bearer '],
    ['a garbage token', 'Bearer not-a-token'],
  ])('%s', async (_label, header) => {
    expectError(await request(app).get('/api/me').set('Authorization', header), 401, 'UNAUTHENTICATED')
  })

  it('an expired token, saying so', async () => {
    const token = await signToken(keys.privateKey, { appRole: 'admin', expiresIn: Math.floor(Date.now() / 1000) - 60 })
    const res = await request(app).get('/api/me').set(bearer(token))
    expectError(res, 401, 'UNAUTHENTICATED')
    expect(res.body.error.message).toMatch(/expired/i)
  })

  it('a Viewer token edited to say admin (signature no longer matches)', async () => {
    const forged = tamperPayload(await viewer(), (c) => {
      ;(c.app_metadata as Record<string, unknown>).role = 'admin'
    })
    expectError(await request(app).get('/api/me').set(bearer(forged)), 401, 'UNAUTHENTICATED')
  })

  it('a token signed with someone else’s key', async () => {
    const token = await signToken(attacker.privateKey, { appRole: 'admin' })
    expectError(await request(app).get('/api/me').set(bearer(token)), 401, 'UNAUTHENTICATED')
  })

  it('an unsigned token (alg: none)', async () => {
    expectError(await request(app).get('/api/me').set(bearer(unsignedToken())), 401, 'UNAUTHENTICATED')
  })

  it('an HS256 token signed with a guessed secret', async () => {
    expectError(await request(app).get('/api/me').set(bearer(await hs256Token())), 401, 'UNAUTHENTICATED')
  })

  it('a token from another issuer', async () => {
    const token = await signToken(keys.privateKey, { appRole: 'admin', issuer: 'https://evil.example/auth/v1' })
    expectError(await request(app).get('/api/me').set(bearer(token)), 401, 'UNAUTHENTICATED')
  })

  it('a token for another audience', async () => {
    const token = await signToken(keys.privateKey, { appRole: 'admin', audience: 'anon' })
    expectError(await request(app).get('/api/me').set(bearer(token)), 401, 'UNAUTHENTICATED')
  })
})

describe('refuses with 403 when the signed-in user has no role this app knows', () => {
  it.each([
    ['no role at all', {}],
    ['an unknown role', { appRole: 'superadmin' }],
    ['a role only in user_metadata, which users can edit', { userMetadata: { role: 'admin' } }],
  ])('%s', async (_label, opts) => {
    const token = await signToken(keys.privateKey, opts)
    expectError(await request(app).get('/api/me').set(bearer(token)), 403, 'FORBIDDEN')
  })

  it('takes the role from app_metadata, never from user_metadata', async () => {
    const token = await signToken(keys.privateKey, { appRole: 'viewer', userMetadata: { role: 'admin' } })
    const res = await request(app).get('/api/me').set(bearer(token))
    expect(res.body.role).toBe('viewer')
  })
})

describe('write guard: requireAuth + requireRole("admin")', () => {
  function writeApp(handler: () => void) {
    const guarded = express()
    guarded.post('/write', requireAuth(verifyToken), requireRole('admin'), (_req, res) => {
      handler()
      res.json({ ok: true })
    })
    guarded.use(errorHandler)
    return guarded
  }

  it('refuses a Viewer with 403 and never runs the handler', async () => {
    const handler = vi.fn()
    const res = await request(writeApp(handler)).post('/write').set(bearer(await viewer()))
    expectError(res, 403, 'FORBIDDEN')
    expect(handler).not.toHaveBeenCalled()
  })

  it('lets the Admin through', async () => {
    const handler = vi.fn()
    const res = await request(writeApp(handler)).post('/write').set(bearer(await admin()))
    expect(res.status).toBe(200)
    expect(handler).toHaveBeenCalledOnce()
  })

  it('refuses a request with no sign-in with 401', async () => {
    const handler = vi.fn()
    expectError(await request(writeApp(handler)).post('/write'), 401, 'UNAUTHENTICATED')
    expect(handler).not.toHaveBeenCalled()
  })
})

describe('everything under /api except /api/health needs a sign-in', () => {
  it('keeps /api/health public', async () => {
    expect((await request(app).get('/api/health')).status).toBe(200)
  })

  it('answers an unknown address with 401 when signed out, so it does not reveal what exists', async () => {
    expectError(await request(app).get('/api/does-not-exist'), 401, 'UNAUTHENTICATED')
  })

  it('answers an unknown address with 404 when signed in', async () => {
    expectError(await request(app).get('/api/does-not-exist').set(bearer(await viewer())), 404, 'NOT_FOUND')
  })
})

describe('when the check itself breaks', () => {
  it('answers 500 with a plain message and no internal details', async () => {
    const broken = buildApp({ db: unusedDb,
      verifyToken: async () => {
        throw new Error('connect ETIMEDOUT 10.0.0.1:443 while fetching keys')
      },
    })
    const res = await request(broken).get('/api/me').set(bearer('anything'))
    expectError(res, 500, 'INTERNAL')
    expect(JSON.stringify(res.body)).not.toMatch(/ETIMEDOUT|10\.0\.0\.1|fetching keys/)
  })

  it('treats an unreachable key server as a server problem, not a bad sign-in', async () => {
    const offline = createTokenVerifier({
      issuer: ISSUER,
      jwks: async () => {
        throw new errors.JWKSTimeout()
      },
    })
    const res = await request(buildApp({ db: unusedDb, verifyToken: offline })).get('/api/me').set(bearer(await viewer()))
    expectError(res, 500, 'INTERNAL')
  })
})

describe('requests the API cannot read', () => {
  it('answers a body that is not valid JSON with 400, not 500', async () => {
    const res = await request(app)
      .post('/api/me')
      .set(bearer(await admin()))
      .set('Content-Type', 'application/json')
      .send('{"date": "2026-12-01",')
    expectError(res, 400, 'VALIDATION_ERROR')
    expect(res.body.error.message).toMatch(/not valid JSON/i)
  })

  it('answers a body that is too large with 413', async () => {
    const res = await request(app)
      .post('/api/me')
      .set(bearer(await admin()))
      .set('Content-Type', 'application/json')
      .send(JSON.stringify({ filler: 'x'.repeat(200_000) }))
    expectError(res, 413, 'VALIDATION_ERROR')
  })
})

describe('code review findings on PR #5', () => {
  it('keeps the real 4xx status for other unreadable requests (unsupported encoding → 415)', async () => {
    const res = await request(app)
      .post('/api/me')
      .set(bearer(await admin()))
      .set('Content-Type', 'application/json')
      .set('Content-Encoding', 'made-up-encoding')
      .send('{"a":1}')
    expectError(res, 415, 'VALIDATION_ERROR')
  })

  it('checks the sign-in before reading the body: signed out with broken JSON is 401', async () => {
    const res = await request(app).post('/api/does-not-exist').set('Content-Type', 'application/json').send('{"a":')
    expectError(res, 401, 'UNAUTHENTICATED')
  })

  it('treats a key it cannot use on the server side as a server problem, not a bad sign-in', async () => {
    const badKeys = createTokenVerifier({
      issuer: ISSUER,
      jwks: async () => {
        throw new errors.JOSENotSupported('Unsupported key curve for this operation')
      },
    })
    const res = await request(buildApp({ db: unusedDb, verifyToken: badKeys })).get('/api/me').set(bearer(await viewer()))
    expectError(res, 500, 'INTERNAL')
  })

  it('accepts the Bearer scheme in any letter case', async () => {
    const res = await request(app).get('/api/me').set('Authorization', `bearer ${await viewer()}`)
    expect(res.status).toBe(200)
  })
})

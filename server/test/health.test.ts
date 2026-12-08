import request from 'supertest'
import { describe, expect, it } from 'vitest'
import { buildApp } from '../src/app.js'
import { TokenError } from '../src/auth/verify-token.js'
import { unusedDb } from './helpers/unusedDb.js'

// No sign-in is needed for the health check, so a verifier that refuses everything is enough.
const app = buildApp({ db: unusedDb,
  verifyToken: async () => {
    throw new TokenError('invalid')
  },
})

describe('GET /api/health', () => {
  it('answers 200 with status ok, without a sign-in', async () => {
    const res = await request(app).get('/api/health')

    expect(res.status).toBe(200)
    expect(res.body).toEqual({ status: 'ok' })
  })
})

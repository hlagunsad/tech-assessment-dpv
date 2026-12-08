import request from 'supertest'
import { afterEach, beforeAll, describe, expect, it, vi, type MockInstance } from 'vitest'
import { buildApp } from '../src/app.js'
import { createTokenVerifier } from '../src/auth/verify-token.js'
import type { Db } from '../src/db.js'
import { expectError } from './helpers/testApp.js'
import { ISSUER, makeKeys, signToken } from './helpers/tokens.js'

// A database stand-in that fails every query with the given Postgres error, as node-postgres reports it.
function failingDb(code: string, message: string): Db {
  return {
    query: async () => {
      throw Object.assign(new Error(message), { code, detail: `internal detail for ${code}` })
    },
  }
}

let admin: { Authorization: string }
let keys: Awaited<ReturnType<typeof makeKeys>>
beforeAll(async () => {
  keys = await makeKeys()
  admin = { Authorization: `Bearer ${await signToken(keys.privateKey, { appRole: 'admin' })}` }
})

let errorLog: MockInstance<typeof console.error> | undefined
afterEach(() => {
  errorLog?.mockRestore()
})

function appWith(db: Db) {
  errorLog = vi.spyOn(console, 'error').mockImplementation(() => {})
  return buildApp({ verifyToken: createTokenVerifier({ issuer: ISSUER, jwks: keys.jwks }), db })
}

describe('a value the database refuses (the backstop behind the input checks)', () => {
  it.each([
    ['23514', 'new row for relation "trips" violates check constraint "trips_revenue_not_negative"'],
    ['22P02', 'invalid input syntax for type numeric: "abc"'],
    ['22003', 'numeric field overflow'],
    ['22007', 'invalid input syntax for type date'],
    ['22008', 'date/time field value out of range'],
  ])('Postgres %s becomes a plain 400, with the detail only in the server log', async (code, message) => {
    const res = await request(appWith(failingDb(code, message))).get('/api/trips').set(admin)

    expectError(res, 400, 'VALIDATION_ERROR')
    expect(JSON.stringify(res.body)).not.toContain(message)
    expect(JSON.stringify(res.body)).not.toContain('internal detail')
    expect(errorLog).toHaveBeenCalled()
  })

  it('any other database failure stays a plain 500', async () => {
    const res = await request(appWith(failingDb('08006', 'connection failure'))).get('/api/trips').set(admin)

    expectError(res, 500, 'INTERNAL')
    expect(JSON.stringify(res.body)).not.toContain('connection failure')
  })
})

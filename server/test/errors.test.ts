import request from 'supertest'
import { afterEach, beforeAll, describe, expect, it, vi, type MockInstance } from 'vitest'
import { buildApp } from '../src/app.js'
import { createTokenVerifier } from '../src/auth/verify-token.js'
import type { Db } from '../src/db.js'
import { expectError } from './helpers/testApp.js'
import { ISSUER, makeKeys, signToken } from './helpers/tokens.js'

// A database stand-in that fails every query with the given Postgres error, as node-postgres reports it.
// A real `detail` can hold the whole failing row, typed values included.
function failingDb(code: string, message: string): Db {
  return {
    query: async () => {
      throw Object.assign(new Error(message), {
        code,
        detail: `internal detail for ${code}: Failing row contains (Mara Quinn, -5.00)`,
        constraint: 'trips_revenue_not_negative',
        table: 'trips',
      })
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
  ])('Postgres %s becomes a plain 400; the log names the error, never the values typed', async (code, message) => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {})
    try {
      const res = await request(appWith(failingDb(code, message))).get('/api/trips').set(admin)

      expectError(res, 400, 'VALIDATION_ERROR')
      expect(JSON.stringify(res.body)).not.toContain(message)
      expect(JSON.stringify(res.body)).not.toContain('internal detail')
      // Postgres's message and detail can both carry what was typed ("abc", the failing row),
      // so the log keeps only the error code, the constraint and the table.
      const logged = JSON.stringify([...errorLog!.mock.calls, ...info.mock.calls])
      expect(logged).not.toContain('Mara Quinn')
      expect(logged).not.toContain(message)
      expect(logged).toContain(code)
      expect(logged).toContain('trips_revenue_not_negative')
    } finally {
      info.mockRestore()
    }
  })

  it('any other database failure stays a plain 500', async () => {
    const res = await request(appWith(failingDb('08006', 'connection failure'))).get('/api/trips').set(admin)

    expectError(res, 500, 'INTERNAL')
    expect(JSON.stringify(res.body)).not.toContain('connection failure')
  })
})

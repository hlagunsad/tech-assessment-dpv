import type { PGlite } from '@electric-sql/pglite'
import type { Express } from 'express'
import type request from 'supertest'
import { expect } from 'vitest'
import { buildApp } from '../../src/app.js'
import { createTokenVerifier } from '../../src/auth/verify-token.js'
import { seededDb } from './testDb.js'
import { ISSUER, makeKeys, signToken } from './tokens.js'

export interface TestApp {
  app: Express
  db: PGlite
  /** Authorization headers for each role. */
  admin: { Authorization: string }
  viewer: { Authorization: string }
}

/** The real app on a freshly seeded in-process database, with tokens for an Admin and a Viewer. */
export async function testApp(): Promise<TestApp> {
  const keys = await makeKeys()
  const db = await seededDb()
  const app = buildApp({ verifyToken: createTokenVerifier({ issuer: ISSUER, jwks: keys.jwks }), db })
  const admin = await signToken(keys.privateKey, { appRole: 'admin', email: 'admin@example.test' })
  const viewer = await signToken(keys.privateKey, { appRole: 'viewer', email: 'viewer@example.test' })
  return { app, db, admin: { Authorization: `Bearer ${admin}` }, viewer: { Authorization: `Bearer ${viewer}` } }
}

/** Checks a refusal has the shared error shape, and returns its fields (for input errors). */
export function expectError(res: request.Response, status: number, code: string): Record<string, string> | undefined {
  expect(res.status).toBe(status)
  expect(res.body.error.code).toBe(code)
  expect(typeof res.body.error.message).toBe('string')
  return res.body.error.fields
}

export { seedRoutes, seedTrips } from '../../../db/seed-data.js'

import request from 'supertest'
import { beforeEach, describe, expect, it } from 'vitest'
import { expectError, seedRoutes, testApp, type TestApp } from './helpers/testApp.js'

let t: TestApp
beforeEach(async () => {
  t = await testApp()
})

describe('GET /api/routes', () => {
  it('returns the routes sorted by name, for either role', async () => {
    const sorted = [...seedRoutes].sort((a, b) => a.name.localeCompare(b.name)).map(({ id, name }) => ({ id, name }))

    for (const who of [t.admin, t.viewer]) {
      const res = await request(t.app).get('/api/routes').set(who)
      expect(res.status).toBe(200)
      expect(res.body).toEqual({ routes: sorted })
    }
  })

  it('refuses a signed-out request with 401', async () => {
    expectError(await request(t.app).get('/api/routes'), 401, 'UNAUTHENTICATED')
  })
})

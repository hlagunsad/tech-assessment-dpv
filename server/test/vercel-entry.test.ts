import request from 'supertest'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { readConfig } from '../src/config.js'

// A made-up address: the pool only connects on the first query, and these tests never query.
const FAKE_DATABASE_URL = 'postgresql://user:not-a-password@127.0.0.1:1/none'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.resetModules()
})

function stubConfig() {
  vi.stubEnv('SUPABASE_URL', 'https://test-project.supabase.co')
  vi.stubEnv('DATABASE_URL', FAKE_DATABASE_URL)
}

// Vercel runs the API from this file's default export, so it must be a working app.
describe('Vercel entrypoint', () => {
  it('default-exports an app that answers GET /api/health', async () => {
    stubConfig()
    const { default: app } = await import('../src/vercel.js')
    const res = await request(app).get('/api/health')

    expect(res.status).toBe(200)
    expect(res.body).toEqual({ status: 'ok' })
  })

  it.each(['/api/me', '/api/trips', '/api/routes'])('refuses %s without a sign-in', async (path) => {
    stubConfig()
    const { default: app } = await import('../src/vercel.js')
    expect((await request(app).get(path)).status).toBe(401)
  })
})

describe('start-up configuration', () => {
  const valid = { SUPABASE_URL: 'https://test-project.supabase.co/', DATABASE_URL: FAKE_DATABASE_URL }

  it('stops with a clear message when SUPABASE_URL is missing', () => {
    expect(() => readConfig({ DATABASE_URL: FAKE_DATABASE_URL })).toThrow(/SUPABASE_URL is not set/)
  })

  it.each(['test-project.supabase.co', 'http://test-project.supabase.co', 'not a url'])(
    'stops with a clear message when SUPABASE_URL is %s',
    (value) => {
      expect(() => readConfig({ ...valid, SUPABASE_URL: value })).toThrow(/SUPABASE_URL is not valid/)
    },
  )

  it.each([undefined, '', '   '])('stops with a clear message when DATABASE_URL is %j', (value) => {
    expect(() => readConfig({ ...valid, DATABASE_URL: value })).toThrow(/DATABASE_URL is not set/)
  })

  it('stops without echoing the connection string when DATABASE_URL is not a postgres address', () => {
    const attempt = () => readConfig({ ...valid, DATABASE_URL: 'mysql://user:secret-value@host/db' })

    expect(attempt).toThrow(/DATABASE_URL is not valid/)
    expect(attempt).not.toThrow(/secret-value/)
  })

  it('accepts an https project address and a postgres connection string', () => {
    expect(readConfig(valid)).toEqual({
      supabaseUrl: 'https://test-project.supabase.co',
      databaseUrl: FAKE_DATABASE_URL,
    })
  })
})

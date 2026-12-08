import request from 'supertest'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { readConfig } from '../src/config.js'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.resetModules()
})

// Vercel runs the API from this file's default export, so it must be a working app.
describe('Vercel entrypoint', () => {
  it('default-exports an app that answers GET /api/health', async () => {
    vi.stubEnv('SUPABASE_URL', 'https://test-project.supabase.co')
    const { default: app } = await import('../src/vercel.js')
    const res = await request(app).get('/api/health')

    expect(res.status).toBe(200)
    expect(res.body).toEqual({ status: 'ok' })
  })

  it('refuses /api/me without a sign-in', async () => {
    vi.stubEnv('SUPABASE_URL', 'https://test-project.supabase.co')
    const { default: app } = await import('../src/vercel.js')
    expect((await request(app).get('/api/me')).status).toBe(401)
  })
})

describe('start-up configuration', () => {
  it('stops with a clear message when SUPABASE_URL is missing', () => {
    expect(() => readConfig({})).toThrow(/SUPABASE_URL is not set/)
  })

  it.each(['test-project.supabase.co', 'http://test-project.supabase.co', 'not a url'])(
    'stops with a clear message when SUPABASE_URL is %s',
    (value) => {
      expect(() => readConfig({ SUPABASE_URL: value })).toThrow(/SUPABASE_URL is not valid/)
    },
  )

  it('accepts an https project address', () => {
    expect(readConfig({ SUPABASE_URL: 'https://test-project.supabase.co/' })).toEqual({
      supabaseUrl: 'https://test-project.supabase.co',
    })
  })
})

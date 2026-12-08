import request from 'supertest'
import { describe, expect, it } from 'vitest'
import app from '../src/vercel.js'

// Vercel runs the API from this file's default export, so it must be a working app.
describe('Vercel entrypoint', () => {
  it('default-exports an app that answers GET /api/health', async () => {
    const res = await request(app).get('/api/health')

    expect(res.status).toBe(200)
    expect(res.body).toEqual({ status: 'ok' })
  })
})

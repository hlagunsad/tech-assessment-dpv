import request from 'supertest'
import { describe, expect, it } from 'vitest'
import { buildApp } from '../src/app.js'

describe('GET /api/health', () => {
  it('answers 200 with status ok', async () => {
    const res = await request(buildApp()).get('/api/health')

    expect(res.status).toBe(200)
    expect(res.body).toEqual({ status: 'ok' })
  })
})

describe('unknown API address', () => {
  it('answers 404 in the shared error shape', async () => {
    const res = await request(buildApp()).get('/api/does-not-exist')

    expect(res.status).toBe(404)
    expect(res.body).toEqual({
      error: { code: 'NOT_FOUND', message: 'No API endpoint at GET /api/does-not-exist' },
    })
  })
})

import request from 'supertest'
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest'
import { scalar } from './helpers/testDb.js'
import { expectError, seedTrips, testApp, type TestApp } from './helpers/testApp.js'

let t: TestApp
let info: MockInstance<typeof console.info>
beforeEach(async () => {
  t = await testApp()
  info = vi.spyOn(console, 'info').mockImplementation(() => {})
})
afterEach(() => {
  info.mockRestore()
})

const scheduled = seedTrips.find((trip) => trip.status === 'Scheduled')!
const patch = (id: string, body: unknown, who = t.admin) =>
  request(t.app).patch(`/api/trips/${id}/status`).set(who).send(body as object)
const statusInDb = async (id: string) => String(await scalar(t.db, 'select status from trips where id = $1', [id]))

describe('PATCH /api/trips/:id/status', () => {
  it.each([
    ['Scheduled', 'Completed'],
    ['Completed', 'Cancelled'],
    ['Cancelled', 'Scheduled'],
    ['Completed', 'Scheduled'],
  ])('moves a trip from %s to %s and returns the updated trip', async (from, to) => {
    const trip = seedTrips.find((candidate) => candidate.status === from)!

    const res = await patch(trip.id, { status: to })

    expect(res.status).toBe(200)
    expect(res.body.trip).toMatchObject({ id: trip.id, tripCode: trip.tripCode, status: to, revenue: trip.revenue })
    expect(await statusInDb(trip.id)).toBe(to)
  })

  it('leaves one log line saying who changed which trip, and to what', async () => {
    await patch(scheduled.id, { status: 'Completed' })

    const lines = info.mock.calls.map(([line]) => JSON.parse(String(line))).filter((e) => e.event === 'trip.status_changed')
    expect(lines).toEqual([
      { event: 'trip.status_changed', by: 'admin@example.test', tripCode: scheduled.tripCode, status: 'Completed' },
    ])
  })

  it.each([['Done'], ['completed'], [undefined]])('refuses status %j with 400 naming the status field', async (status) => {
    const res = await patch(scheduled.id, status === undefined ? {} : { status })

    expect(expectError(res, 400, 'VALIDATION_ERROR')).toEqual({ status: 'Choose Scheduled, Completed or Cancelled.' })
    expect(await statusInDb(scheduled.id)).toBe('Scheduled')
  })

  it('refuses other fields in the body', async () => {
    const res = await patch(scheduled.id, { status: 'Completed', revenue: '0.00' })

    expect(expectError(res, 400, 'VALIDATION_ERROR')).toEqual({ revenue: 'This field cannot be set.' })
    expect(await statusInDb(scheduled.id)).toBe('Scheduled')
  })

  it('refuses an id that is not a UUID with 400 naming the id', async () => {
    const res = await patch('TRP-0012', { status: 'Completed' })

    expect(expectError(res, 400, 'VALIDATION_ERROR')).toEqual({ id: 'This is not a trip id.' })
  })

  it('answers 404 for a trip that does not exist', async () => {
    expectError(await patch('20000000-0000-4000-8000-000000009999', { status: 'Completed' }), 404, 'NOT_FOUND')
  })

  it('refuses a Viewer with 403 and leaves the trip unchanged', async () => {
    expectError(await patch(scheduled.id, { status: 'Completed' }, t.viewer), 403, 'FORBIDDEN')
    expect(await statusInDb(scheduled.id)).toBe('Scheduled')
  })

  it('refuses a signed-out request with 401', async () => {
    const res = await request(t.app).patch(`/api/trips/${scheduled.id}/status`).send({ status: 'Completed' })

    expectError(res, 401, 'UNAUTHENTICATED')
    expect(await statusInDb(scheduled.id)).toBe('Scheduled')
  })
})

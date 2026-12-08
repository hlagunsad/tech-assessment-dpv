import request from 'supertest'
import { beforeEach, describe, expect, it } from 'vitest'
import { expectError, seedRoutes, seedTrips, testApp, type TestApp } from './helpers/testApp.js'

let t: TestApp
beforeEach(async () => {
  t = await testApp()
})

const routeName = (id: string) => seedRoutes.find((r) => r.id === id)!.name

/** What the API should send for a seed trip. */
function expected(trip: (typeof seedTrips)[number]) {
  return {
    id: trip.id,
    tripCode: trip.tripCode,
    tripDate: trip.tripDate,
    routeId: trip.routeId,
    routeName: routeName(trip.routeId),
    driverName: trip.driverName,
    passengers: trip.passengers,
    revenue: trip.revenue,
    operatingCost: trip.operatingCost,
    status: trip.status,
  }
}

const newestFirst = [...seedTrips].sort((a, b) => b.tripDate.localeCompare(a.tripDate))

describe('GET /api/trips', () => {
  it('returns every seed trip, newest date first, with all its fields', async () => {
    const res = await request(t.app).get('/api/trips').set(t.admin)

    expect(res.status).toBe(200)
    expect(res.body.trips).toEqual(newestFirst.map(expected))
  })

  it('sends money as exact two-decimal text and dates exactly as stored, never shifted', async () => {
    const res = await request(t.app).get('/api/trips').set(t.admin)
    const trip10 = res.body.trips.find((trip: { tripCode: string }) => trip.tripCode === 'TRP-0010')

    expect(trip10.revenue).toBe('1140.75')
    expect(trip10.operatingCost).toBe('702.25')
    expect(trip10.tripDate).toBe('2026-12-02')
    expect(typeof trip10.passengers).toBe('number')
  })

  it('gives the Viewer exactly the same rows as the Admin', async () => {
    const asAdmin = await request(t.app).get('/api/trips').set(t.admin)
    const asViewer = await request(t.app).get('/api/trips').set(t.viewer)

    expect(asViewer.status).toBe(200)
    expect(asViewer.body).toEqual(asAdmin.body)
  })

  it.each([
    ['Completed', 8],
    ['Scheduled', 4],
    ['Cancelled', 3],
  ])('?status=%s returns only those trips (%i in the seed), newest first', async (status, count) => {
    const res = await request(t.app).get('/api/trips').query({ status }).set(t.viewer)

    expect(res.status).toBe(200)
    expect(res.body.trips).toEqual(newestFirst.filter((trip) => trip.status === status).map(expected))
    expect(res.body.trips).toHaveLength(count)
  })

  it.each([['Bogus'], ['completed'], ['']])('refuses ?status=%j with 400 naming the status field', async (status) => {
    const res = await request(t.app).get('/api/trips').query({ status }).set(t.admin)

    const fields = expectError(res, 400, 'VALIDATION_ERROR')
    expect(fields).toEqual({ status: 'Choose Scheduled, Completed or Cancelled.' })
  })

  it('refuses the status given twice', async () => {
    const res = await request(t.app).get('/api/trips?status=Completed&status=Cancelled').set(t.admin)

    expect(expectError(res, 400, 'VALIDATION_ERROR')).toHaveProperty('status')
  })

  it('refuses a signed-out request with 401', async () => {
    expectError(await request(t.app).get('/api/trips'), 401, 'UNAUTHENTICATED')
  })
})

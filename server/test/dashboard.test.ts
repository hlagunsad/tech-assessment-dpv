import request from 'supertest'
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest'
import type { Db } from '../src/db.js'
import { getDashboard } from '../src/services/dashboardService.js'
import { expectError, seedRoutes, seedTrips, testApp, type TestApp } from './helpers/testApp.js'

// GET /api/dashboard, checked against the hand-worked totals in docs/seed-totals.md.
// Money counts completed trips only; the seed gives cancelled and scheduled trips real amounts,
// so a query that forgets that rule gets different numbers, not the same ones.

let t: TestApp
let info: MockInstance<typeof console.info>
beforeEach(async () => {
  t = await testApp()
  info = vi.spyOn(console, 'info').mockImplementation(() => {})
})
afterEach(() => {
  info.mockRestore()
})

const routeId = (name: string) => seedRoutes.find((route) => route.name === name)!.id
const tripId = (code: string) => seedTrips.find((trip) => trip.tripCode === code)!.id

const seedTotals = { totalTrips: 15, completedTrips: 8, revenue: '11380.75', expenses: '7402.75', profit: '3978.00' }

const seedByRoute = [
  { routeId: routeId('Route A - Harbor Line'), routeName: 'Route A - Harbor Line', revenue: '3390.75', operatingCost: '2102.25' },
  { routeId: routeId('Route B - University Express'), routeName: 'Route B - University Express', revenue: '3000.00', operatingCost: '1890.00' },
  { routeId: routeId('Route C - Airport Shuttle'), routeName: 'Route C - Airport Shuttle', revenue: '4990.00', operatingCost: '3410.50' },
]

async function dashboard(as = t.admin) {
  const res = await request(t.app).get('/api/dashboard').set(as)
  expect(res.status).toBe(200)
  return res.body as { totals: typeof seedTotals; byRoute: typeof seedByRoute }
}

describe('GET /api/dashboard: the five totals (TAH-37)', () => {
  it('matches the hand-worked seed totals exactly', async () => {
    expect((await dashboard()).totals).toEqual(seedTotals)
  })

  it('sends counts as numbers and money as exact two-decimal text', async () => {
    const { totals } = await dashboard()

    expect(typeof totals.totalTrips).toBe('number')
    expect(typeof totals.completedTrips).toBe('number')
    for (const amount of [totals.revenue, totals.expenses, totals.profit]) {
      expect(amount).toMatch(/^\d+\.\d{2}$/)
    }
  })

  it('moves by exactly one trip when the Admin completes a scheduled trip', async () => {
    // TRP-0012 is Scheduled in the seed: revenue 1500.00, operating cost 940.00.
    const done = await request(t.app)
      .patch(`/api/trips/${tripId('TRP-0012')}/status`)
      .set(t.admin)
      .send({ status: 'Completed' })
    expect(done.status).toBe(200)

    expect((await dashboard()).totals).toEqual({
      totalTrips: 15,
      completedTrips: 9,
      revenue: '12880.75',
      expenses: '8342.75',
      profit: '4538.00',
    })
  })

  it('counts scheduled and cancelled trips in Total trips but adds nothing to the money', async () => {
    await t.db.query(`update trips set status = case when status = 'Completed' then 'Cancelled' else status end`)

    const { totals, byRoute } = await dashboard()

    expect(totals).toEqual({ totalTrips: 15, completedTrips: 0, revenue: '0.00', expenses: '0.00', profit: '0.00' })
    expect(byRoute.map((route) => [route.routeName, route.revenue, route.operatingCost])).toEqual([
      ['Route A - Harbor Line', '0.00', '0.00'],
      ['Route B - University Express', '0.00', '0.00'],
      ['Route C - Airport Shuttle', '0.00', '0.00'],
    ])
  })
})

describe('GET /api/dashboard: revenue and cost by route (TAH-38)', () => {
  it('gives each route its completed revenue and operating cost, sorted by name', async () => {
    expect((await dashboard()).byRoute).toEqual(seedByRoute)
  })

  it('still lists a route that has no trips at all, with 0.00, in name order', async () => {
    // Added last, but its name sorts first: the list must follow the names, not the order of adding.
    await t.db.query(`insert into routes (name) values ('Route 0 - Depot Loop')`)

    const { byRoute } = await dashboard()

    expect(byRoute.map((route) => route.routeName)).toEqual(['Route 0 - Depot Loop', ...seedByRoute.map((route) => route.routeName)])
    expect(byRoute[0]).toMatchObject({ revenue: '0.00', operatingCost: '0.00' })
  })
})

describe('GET /api/dashboard: the totals and the chart always agree (code review)', () => {
  it('reads both in one statement, so they describe the same moment', async () => {
    // Two statements on a connection pool can run on different connections, and under Postgres'
    // default isolation each statement sees its own moment: a status change landing between them
    // would make the tiles and the chart disagree. One statement sees one moment.
    const statements: string[] = []
    const counting: Db = {
      query: (sql, params) => {
        statements.push(sql)
        return t.db.query(sql, params)
      },
    }

    const dashboard = await getDashboard(counting)

    expect(statements).toHaveLength(1)
    expect(dashboard).toEqual({ totals: seedTotals, byRoute: seedByRoute })
  })

  it('still sends the totals when there are no routes at all', async () => {
    await t.db.exec('delete from trips; delete from routes;')

    expect(await dashboard()).toEqual({
      totals: { totalTrips: 0, completedTrips: 0, revenue: '0.00', expenses: '0.00', profit: '0.00' },
      byRoute: [],
    })
  })
})

describe('GET /api/dashboard: very large totals (code review)', () => {
  it('adds up past a trillion dollars without overflowing', async () => {
    // 10,001 completed trips at the largest amount a trip can hold (99,999,999.99).
    await t.db.query(
      `insert into trips (trip_date, route_id, driver_name, passengers, revenue, operating_cost, status)
       select '2026-12-01', $1, 'Load Test', 1, 99999999.99, 0, 'Completed' from generate_series(1, 10001)`,
      [routeId('Route A - Harbor Line')],
    )

    const { totals } = await dashboard()

    const cents = 1138075n + 10001n * 9999999999n // the seed's completed revenue plus the new trips
    const expected = `${cents / 100n}.${String(cents % 100n).padStart(2, '0')}`
    expect(totals.revenue).toBe(expected)
    expect(totals.completedTrips).toBe(10009)
  })
})

describe('GET /api/dashboard: who may see it', () => {
  it('gives the Viewer exactly what the Admin gets', async () => {
    expect(await dashboard(t.viewer)).toEqual(await dashboard(t.admin))
  })

  it('refuses a signed-out request', async () => {
    expectError(await request(t.app).get('/api/dashboard'), 401, 'UNAUTHENTICATED')
  })
})

describe('GET /api/dashboard: logging (TAH-41)', () => {
  it('leaves one log line per request with who asked and how long it took', async () => {
    await dashboard()

    const lines = info.mock.calls.map(([line]) => JSON.parse(String(line)) as Record<string, unknown>)
    const loaded = lines.filter((line) => line.event === 'dashboard.loaded')
    expect(loaded).toHaveLength(1)
    expect(loaded[0]).toEqual({ event: 'dashboard.loaded', by: 'admin@example.test', ms: expect.any(Number) })
    expect(Number.isInteger(loaded[0]!.ms)).toBe(true)
  })

  it('logs a failed query in full and gives the person a plain message', async () => {
    const errorLog = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      await t.db.exec('drop table trips')

      const res = await request(t.app).get('/api/dashboard').set(t.admin)

      expectError(res, 500, 'INTERNAL')
      expect(JSON.stringify(res.body)).not.toContain('trips')
      expect(errorLog).toHaveBeenCalled()
      expect(String(errorLog.mock.calls[0]![0])).toContain('GET /api/dashboard')
    } finally {
      errorLog.mockRestore()
    }
  })
})

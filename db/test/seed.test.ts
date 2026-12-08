import type { PGlite } from '@electric-sql/pglite'
import { beforeEach, describe, expect, it } from 'vitest'
import { applySchema, resetData, seedData } from '../database.js'
import { freshDb, scalar } from './helpers.js'

// Worked out by hand from the seed table in seed-data.ts, independently of the code under test.
// Also written down in docs/seed-totals.md; the dashboard tests (M3) reuse these numbers.
const EXPECTED = {
  totalTrips: '15',
  byStatus: { Cancelled: '3', Completed: '8', Scheduled: '4' },
  completedRevenue: '11380.75',
  completedCost: '7402.75',
  completedProfit: '3978.00',
  byRoute: [
    { name: 'Route A - Harbor Line', revenue: '3390.75', operating_cost: '2102.25' },
    { name: 'Route B - University Express', revenue: '3000.00', operating_cost: '1890.00' },
    { name: 'Route C - Airport Shuttle', revenue: '4990.00', operating_cost: '3410.50' },
  ],
}

async function snapshot(db: PGlite) {
  const { rows } = await db.query<{ trip_code: string; status: string }>(
    'select trip_code, status from trips order by trip_code',
  )
  return { routes: await scalar(db, 'select count(*) from routes'), trips: rows }
}

describe('seed data', () => {
  let db: PGlite

  beforeEach(async () => {
    db = await freshDb()
    await applySchema(db)
    await seedData(db)
  })

  it('loads 3 routes and 15 trips covering all three statuses and all three routes', async () => {
    expect(await scalar(db, 'select count(*) from routes')).toBe('3')
    expect(await scalar(db, 'select count(*) from trips')).toBe(EXPECTED.totalTrips)
    const { rows } = await db.query<{ status: string; n: string }>(
      'select status, count(*)::text as n from trips group by status order by status',
    )
    expect(Object.fromEntries(rows.map((r) => [r.status, r.n]))).toEqual(EXPECTED.byStatus)
    expect(await scalar(db, 'select count(distinct route_id) from trips')).toBe('3')
    expect(Number(await scalar(db, 'select count(distinct trip_date) from trips'))).toBeGreaterThan(10)
  })

  it('adds nothing when it runs a second time', async () => {
    const before = await snapshot(db)
    await seedData(db)
    expect(await snapshot(db)).toEqual(before)
  })

  it('leaves trips added by people untouched when it runs again', async () => {
    await db.query(
      `insert into trips (trip_date, route_id, driver_name, passengers, revenue, operating_cost)
       select '2026-12-20', id, 'Added Later', 3, 30, 10 from routes limit 1`,
    )
    await db.query("update trips set status = 'Completed' where trip_code = 'TRP-0012'")
    await seedData(db)
    expect(await scalar(db, 'select count(*) from trips')).toBe('16')
    expect(await scalar(db, "select status from trips where trip_code = 'TRP-0012'")).toBe('Completed')
  })

  it('never moves the trip-code counter backwards, so the code of a deleted trip is not reused', async () => {
    const add = () =>
      db.query<{ trip_code: string }>(
        `insert into trips (trip_date, route_id, driver_name, passengers, revenue, operating_cost)
         select '2026-12-20', id, 'Added Later', 3, 30, 10 from routes limit 1 returning trip_code`,
      )
    await add() // TRP-0016
    await add() // TRP-0017
    await db.query("delete from trips where trip_code = 'TRP-0017'")
    await seedData(db)
    const { rows } = await add()
    expect(rows[0]?.trip_code).toBe('TRP-0018')
  })

  it('does not bring back seed trips or routes that people deleted', async () => {
    await db.query("delete from trips where trip_code = 'TRP-0004'")
    await seedData(db)
    expect(await scalar(db, "select count(*) from trips where trip_code = 'TRP-0004'")).toBe('0')
    expect(await scalar(db, 'select count(*) from trips')).toBe('14')
  })

  it('does not fail when a route with a seed name already exists under another id', async () => {
    const other = await freshDb()
    await applySchema(other)
    await other.query("insert into routes (name) values ('Route A - Harbor Line')")
    await expect(seedData(other)).resolves.toBe('skipped')
  })

  it('makes the next trip an Admin adds TRP-0016', async () => {
    const { rows } = await db.query<{ trip_code: string }>(
      `insert into trips (trip_date, route_id, driver_name, passengers, revenue, operating_cost)
       select '2026-12-20', id, 'Added Later', 3, 30, 10 from routes limit 1 returning trip_code`,
    )
    expect(rows[0]?.trip_code).toBe('TRP-0016')
  })

  it('has the hand-worked totals for completed trips', async () => {
    const completed = "where status = 'Completed'"
    expect(await scalar(db, `select sum(revenue)::text from trips ${completed}`)).toBe(EXPECTED.completedRevenue)
    expect(await scalar(db, `select sum(operating_cost)::text from trips ${completed}`)).toBe(EXPECTED.completedCost)
    expect(await scalar(db, `select sum(revenue - operating_cost)::text from trips ${completed}`)).toBe(
      EXPECTED.completedProfit,
    )
    const { rows } = await db.query(
      `select r.name,
              coalesce(sum(t.revenue) filter (where t.status = 'Completed'), 0)::text as revenue,
              coalesce(sum(t.operating_cost) filter (where t.status = 'Completed'), 0)::text as operating_cost
       from routes r left join trips t on t.route_id = r.id
       group by r.name order by r.name`,
    )
    expect(rows).toEqual(EXPECTED.byRoute)
  })

  it('reset wipes everything and reseeds to the same state', async () => {
    const before = await snapshot(db)
    await db.query(
      `insert into trips (trip_date, route_id, driver_name, passengers, revenue, operating_cost)
       select '2026-12-20', id, 'Added Later', 3, 30, 10 from routes limit 1`,
    )
    await db.query("update trips set status = 'Cancelled' where trip_code = 'TRP-0001'")
    await resetData(db)
    expect(await snapshot(db)).toEqual(before)
  })
})

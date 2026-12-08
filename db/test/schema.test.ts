import type { PGlite } from '@electric-sql/pglite'
import { beforeEach, describe, expect, it } from 'vitest'
import { applySchema } from '../database.js'
import { freshDb, scalar } from './helpers.js'

const ROUTE_ID = '10000000-0000-4000-8000-000000000001'

async function insertTrip(db: PGlite, overrides: Record<string, unknown> = {}) {
  const trip = {
    trip_date: '2026-12-01',
    route_id: ROUTE_ID,
    driver_name: 'Test Driver',
    passengers: 10,
    revenue: '100.00',
    operating_cost: '60.00',
    status: 'Scheduled',
    ...overrides,
  }
  const cols = Object.keys(trip)
  const placeholders = cols.map((_, i) => `$${i + 1}`).join(', ')
  return db.query(`insert into trips (${cols.join(', ')}) values (${placeholders}) returning trip_code`, Object.values(trip))
}

describe('schema', () => {
  let db: PGlite

  beforeEach(async () => {
    db = await freshDb()
    await applySchema(db)
    await db.query('insert into routes (id, name) values ($1, $2)', [ROUTE_ID, 'Test Route'])
  })

  it('can be applied again without error or data loss', async () => {
    await insertTrip(db)
    await applySchema(db)
    expect(await scalar(db, 'select count(*) from trips')).toBe('1')
  })

  it('has row-level security switched on for both tables', async () => {
    const { rows } = await db.query<{ relname: string; relrowsecurity: boolean }>(
      "select relname, relrowsecurity from pg_class where relname in ('routes', 'trips') order by relname",
    )
    expect(rows).toEqual([
      { relname: 'routes', relrowsecurity: true },
      { relname: 'trips', relrowsecurity: true },
    ])
  })

  // Second lock behind the switched-off Data API: even with Supabase's default table grants,
  // the browser's role (anon) can neither read nor write trips.
  it('blocks the anon role from reading or writing trips even with table grants', async () => {
    await insertTrip(db)
    await db.exec(`
      do $$ begin
        if not exists (select from pg_roles where rolname = 'anon') then create role anon; end if;
      end $$;
      grant usage on schema public to anon;
      grant select, insert, update, delete on routes, trips to anon;
      grant usage on sequence trip_code_seq to anon;
    `)
    await db.exec('set role anon')
    try {
      expect(await scalar(db, 'select count(*) from trips')).toBe('0')
      expect(await scalar(db, 'select count(*) from routes')).toBe('0')
      await expect(insertTrip(db)).rejects.toThrow(/row-level security/)
      const updated = await db.query("update trips set status = 'Cancelled' returning id")
      expect(updated.rows).toHaveLength(0)
    } finally {
      await db.exec('reset role')
    }
    expect(await scalar(db, "select status from trips")).toBe('Scheduled')
  })

  it('gives a new trip the next TRP code and the Scheduled status by default', async () => {
    const { rows } = await db.query<{ trip_code: string; status: string }>(
      `insert into trips (trip_date, route_id, driver_name, passengers, revenue, operating_cost)
       values ('2026-12-01', $1, 'Test Driver', 5, 50, 20) returning trip_code, status`,
      [ROUTE_ID],
    )
    expect(rows[0]).toEqual({ trip_code: 'TRP-0001', status: 'Scheduled' })
  })

  it('keeps trip codes unique past TRP-9999', async () => {
    await db.query("select setval('trip_code_seq', 9999)")
    const { rows } = await insertTrip(db)
    expect((rows[0] as { trip_code: string }).trip_code).toBe('TRP-10000')
  })

  it.each([
    ['negative revenue', { revenue: '-0.01' }],
    ['negative operating cost', { operating_cost: '-5.00' }],
    ['negative passengers', { passengers: -1 }],
    ['passengers above the cap of 100', { passengers: 101 }],
    ['a status outside the three allowed values', { status: 'Delayed' }],
    ['a lower-case status', { status: 'completed' }],
    ['an empty driver name', { driver_name: '   ' }],
    ['a route that does not exist', { route_id: '10000000-0000-4000-8000-0000000000ff' }],
  ])('refuses %s', async (_label, overrides) => {
    await expect(insertTrip(db, overrides)).rejects.toThrow()
    expect(await scalar(db, 'select count(*) from trips')).toBe('0')
  })

  it('accepts zero passengers, zero revenue and zero cost', async () => {
    await expect(insertTrip(db, { passengers: 0, revenue: '0', operating_cost: '0' })).resolves.toBeDefined()
  })

  it('stores money exactly to the cent', async () => {
    await insertTrip(db, { revenue: '0.10', operating_cost: '0.20' })
    await insertTrip(db, { revenue: '0.20', operating_cost: '0.10' })
    expect(await scalar(db, 'select sum(revenue + operating_cost)::text from trips')).toBe('0.60')
  })
})

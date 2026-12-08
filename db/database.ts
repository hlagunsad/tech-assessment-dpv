import { readFile } from 'node:fs/promises'
import { seedRoutes, seedTrips } from './seed-data.js'

/**
 * The two calls the setup needs. Both a node-postgres client (wrapped) and PGlite
 * (used by the tests) fit this shape, so the same code runs against both.
 */
export interface Db {
  query(sql: string, params?: unknown[]): Promise<{ rows: unknown[] }>
  exec(sql: string): Promise<unknown>
}

export type SeedResult = 'seeded' | 'skipped'

const SCHEMA_FILE = new URL('./schema.sql', import.meta.url)

/** Creates whatever is missing: sequence, function, tables, indexes, row-level security. */
export async function applySchema(db: Db): Promise<void> {
  await db.exec(await readFile(SCHEMA_FILE, 'utf8'))
}

/**
 * Loads the fictional routes and trips, but only into empty tables. Once any route or trip
 * exists the data belongs to the people using the app: running this again adds nothing,
 * changes nothing and does not bring back rows they deleted.
 */
export async function seedData(db: Db): Promise<SeedResult> {
  return inTransaction(db, async () => {
    const { rows } = await db.query(
      'select (select count(*) from routes)::int + (select count(*) from trips)::int as n',
    )
    const existing = Number((rows[0] as { n: number | string }).n)
    if (existing > 0) {
      await moveTripCodeCounterForward(db)
      return 'skipped'
    }
    await insertSeedRows(db)
    return 'seeded'
  })
}

/** Deletes every trip and route, then loads the seed again. Destructive: callers must ask first. */
export async function resetData(db: Db): Promise<void> {
  await inTransaction(db, async () => {
    await db.exec('truncate table trips, routes')
    await insertSeedRows(db)
  })
}

async function insertSeedRows(db: Db): Promise<void> {
  for (const route of seedRoutes) {
    await db.query('insert into routes (id, name) values ($1, $2)', [route.id, route.name])
  }
  for (const t of seedTrips) {
    await db.query(
      `insert into trips
         (id, trip_code, trip_date, route_id, driver_name, passengers, revenue, operating_cost, status)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [t.id, t.tripCode, t.tripDate, t.routeId, t.driverName, t.passengers, t.revenue, t.operatingCost, t.status],
    )
  }
  await moveTripCodeCounterForward(db)
}

/**
 * Seed trips bring their own codes, so the counter must end up past the highest code in use.
 * It only ever moves forward: codes handed out before, even for trips since deleted, are never reused.
 */
async function moveTripCodeCounterForward(db: Db): Promise<void> {
  await db.query(
    `select setval('trip_code_seq', greatest(codes.highest, seq.used, 1), greatest(codes.highest, seq.used) > 0)
     from (
       select coalesce(max(substring(trip_code from 5)::bigint), 0) as highest
       from trips
       where trip_code ~ '^TRP-[0-9]+$'
     ) as codes,
     (select case when is_called then last_value else 0 end as used from trip_code_seq) as seq`,
  )
}

async function inTransaction<T>(db: Db, work: () => Promise<T>): Promise<T> {
  await db.exec('begin')
  try {
    const result = await work()
    await db.exec('commit')
    return result
  } catch (error) {
    // If the rollback fails too (for example the connection dropped), report the original error.
    await db.exec('rollback').catch(() => undefined)
    throw error
  }
}

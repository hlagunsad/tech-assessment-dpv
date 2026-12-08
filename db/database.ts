import { readFile } from 'node:fs/promises'
import { seedRoutes, seedTrips } from './seed-data.js'

/**
 * The two calls the setup needs. Both a node-postgres client (wrapped) and PGlite
 * (used by the tests) fit this shape, so the same code runs against both.
 */
export interface Db {
  query(sql: string, params?: unknown[]): Promise<unknown>
  exec(sql: string): Promise<unknown>
}

const SCHEMA_FILE = new URL('./schema.sql', import.meta.url)

/** Creates whatever is missing: sequence, function, tables, indexes, row-level security. */
export async function applySchema(db: Db): Promise<void> {
  await db.exec(await readFile(SCHEMA_FILE, 'utf8'))
}

/**
 * Loads the fictional routes and trips. Rows that already exist (same id, code or route name)
 * are left exactly as they are, so running it again adds nothing and never undoes changes.
 */
export async function seedData(db: Db): Promise<void> {
  await inTransaction(db, async () => {
    await insertSeedRows(db)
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
    await db.query('insert into routes (id, name) values ($1, $2) on conflict do nothing', [route.id, route.name])
  }
  for (const t of seedTrips) {
    await db.query(
      `insert into trips
         (id, trip_code, trip_date, route_id, driver_name, passengers, revenue, operating_cost, status)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       on conflict do nothing`,
      [t.id, t.tripCode, t.tripDate, t.routeId, t.driverName, t.passengers, t.revenue, t.operatingCost, t.status],
    )
  }
  // Seed trips bring their own codes, so move the sequence past the highest code in use.
  // It never moves backwards, so codes already handed out are not reused.
  await db.query(
    `select setval('trip_code_seq', greatest(highest, 1), highest > 0)
     from (
       select coalesce(max(substring(trip_code from 5)::bigint), 0) as highest
       from trips
       where trip_code ~ '^TRP-[0-9]+$'
     ) as codes`,
  )
}

async function inTransaction(db: Db, work: () => Promise<void>): Promise<void> {
  await db.exec('begin')
  try {
    await work()
    await db.exec('commit')
  } catch (error) {
    await db.exec('rollback')
    throw error
  }
}

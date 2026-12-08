import { PGlite, types } from '@electric-sql/pglite'
import { applySchema, seedData } from '../../../db/database.js'

let shared: PGlite | undefined

/**
 * A Postgres running inside the test process, with the real schema (db/schema.sql) and the real
 * seed (db/seed-data.ts): 3 routes and 15 trips. Never touches Supabase.
 * Starting PGlite takes a couple of seconds, so each test file starts it once; every call here
 * rebuilds the schema from scratch, so each test starts from the same data and the same trip-code counter.
 *
 * A bigint (count(*), say) comes back as text, as node-postgres returns it in production. PGlite on its
 * own returns a number, which would hide a missing ::int cast from every test.
 */
export async function seededDb(): Promise<PGlite> {
  if (!shared) {
    shared = new PGlite({ parsers: { [types.INT8]: (value: string) => value } })
    await shared.waitReady
  }
  await shared.exec('drop schema public cascade; create schema public;')
  await applySchema(shared)
  await seedData(shared)
  return shared
}

/** First column of the first row. */
export async function scalar(db: PGlite, sql: string, params: unknown[] = []): Promise<unknown> {
  const { rows } = await db.query<Record<string, unknown>>(sql, params)
  const first = rows[0]
  if (!first) throw new Error(`no rows for: ${sql}`)
  return Object.values(first)[0]
}

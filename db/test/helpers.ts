import { PGlite } from '@electric-sql/pglite'

let shared: PGlite | undefined

/**
 * An empty Postgres running inside the test process. Never touches Supabase.
 * Starting PGlite takes about two seconds, so each test file starts it once and every
 * call here wipes the public schema instead, which gives each test a clean database.
 */
export async function freshDb(): Promise<PGlite> {
  if (!shared) {
    shared = new PGlite()
    await shared.waitReady
  }
  await shared.exec('drop schema public cascade; create schema public;')
  return shared
}

/** First column of the first row, as text. */
export async function scalar(db: PGlite, sql: string, params: unknown[] = []): Promise<string> {
  const { rows } = await db.query<Record<string, unknown>>(sql, params)
  const first = rows[0]
  if (!first) throw new Error(`no rows for: ${sql}`)
  return String(Object.values(first)[0])
}

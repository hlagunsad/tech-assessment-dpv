import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import pg from 'pg'

// The repo root (two levels up from server/src or server/dist), where .env and a relative
// DATABASE_CA_CERT path are read from, as in db/setup.ts.
const REPO_ROOT = fileURLToPath(new URL('../../', import.meta.url))

/**
 * The one call the API makes on the database. node-postgres's Pool fits it, and so does PGlite,
 * the in-process Postgres the tests use, so the same SQL runs against both.
 */
export interface Db {
  query(sql: string, params?: unknown[]): Promise<{ rows: unknown[] }>
}

/**
 * A small connection pool for the API. On Vercel each running function keeps its own pool, so it stays
 * small; Supabase's transaction pooler (DATABASE_URL on Vercel) shares the real connections behind it.
 */
export function createPool(databaseUrl: string, env: NodeJS.ProcessEnv = process.env): pg.Pool {
  const pool = new pg.Pool({
    connectionString: withoutSslParams(databaseUrl),
    ssl: sslOptions(env),
    max: 3,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 10_000,
  })
  // When the server closes an idle connection (the pooler timing it out, a restart), node-postgres
  // reports it as an 'error' event on the pool. With no listener Node throws it and the whole API
  // stops. Logged instead: the pool simply opens a new connection for the next query.
  pool.on('error', (error) => {
    console.error('[db] An idle database connection was closed:', error.message)
  })
  return pool
}

/**
 * Same rule as db/setup.ts: with DATABASE_CA_CERT (Supabase's CA certificate, a file path) the server's
 * identity is checked; without it the connection is still encrypted but the server is not verified.
 */
function sslOptions(env: NodeJS.ProcessEnv): pg.PoolConfig['ssl'] {
  const caFile = env.DATABASE_CA_CERT?.trim()
  if (caFile) {
    return { ca: readFileSync(resolve(REPO_ROOT, caFile), 'utf8'), rejectUnauthorized: true }
  }
  // Said once at start-up, as db:setup does, so an unverified connection is never silent.
  console.warn(
    '[db] DATABASE_CA_CERT is not set: the database connection is encrypted, but the server it connects to is not verified.',
  )
  return { rejectUnauthorized: false }
}

/** SSL settings in the connection string would override the ssl option above, so they are removed. */
function withoutSslParams(connectionString: string): string {
  const url = new URL(connectionString)
  for (const key of ['sslmode', 'ssl', 'sslcert', 'sslkey', 'sslrootcert']) url.searchParams.delete(key)
  return url.toString()
}

// npm run db:setup              create what is missing, load the seed, make sure both logins exist
// npm run db:reset -- --yes     same, but first delete every trip and route (destructive)
//
// Reads ../.env. Never prints a password, key or connection string.

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createClient } from '@supabase/supabase-js'
import pg from 'pg'
import { applySchema, resetData, seedData, type Db } from './database.js'
import { ensureUser, type AdminApi, type Role } from './users.js'

const REQUIRED = [
  'DATABASE_URL',
  'SUPABASE_URL',
  'SUPABASE_SECRET_KEY',
  'SEED_ADMIN_EMAIL',
  'SEED_ADMIN_PASSWORD',
  'SEED_VIEWER_EMAIL',
  'SEED_VIEWER_PASSWORD',
] as const

type Env = Record<(typeof REQUIRED)[number], string>

function readEnv(): Env {
  const missing = REQUIRED.filter((name) => !process.env[name]?.trim())
  if (missing.length > 0) {
    fail(`Missing in .env: ${missing.join(', ')}. Copy .env.example to .env and fill them in.`)
  }
  const env = Object.fromEntries(REQUIRED.map((name) => [name, process.env[name]!.trim()])) as Env
  if (env.DATABASE_URL.includes('[YOUR-')) {
    fail('DATABASE_URL still has the [YOUR-DATABASE-PASSWORD] placeholder. Put the real database password in .env.')
  }
  return env
}

function fail(message: string): never {
  console.error(`db setup: ${message}`)
  process.exit(1)
}

async function main(): Promise<void> {
  const args = process.argv.slice(2)
  const reset = args.includes('--reset')
  if (reset && !args.includes('--yes')) {
    fail('db:reset deletes every trip and route, including ones added in the app. Run: npm run db:reset -- --yes')
  }
  const env = readEnv()

  const client = new pg.Client({ connectionString: withoutSslParams(env.DATABASE_URL), ssl: sslOptions() })
  await client.connect()
  const db: Db = { query: (sql, params) => client.query(sql, params), exec: (sql) => client.query(sql) }

  try {
    await applySchema(db)
    if (reset) {
      await resetData(db)
      console.log('Deleted all trips and routes, then reloaded the seed.')
    } else if ((await seedData(db)) === 'skipped') {
      console.log('Tables already hold data, so the sample data was not loaded again (nothing was changed).')
    }

    const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    })
    const admin: AdminApi = supabase.auth.admin
    const logins: { email: string; password: string; role: Role }[] = [
      { email: env.SEED_ADMIN_EMAIL, password: env.SEED_ADMIN_PASSWORD, role: 'admin' },
      { email: env.SEED_VIEWER_EMAIL, password: env.SEED_VIEWER_PASSWORD, role: 'viewer' },
    ]
    const users = []
    for (const login of logins) users.push(await ensureUser(admin, login))

    await printSummary(client, users)
  } finally {
    await client.end()
  }
}

/**
 * Supabase's database certificate is signed by Supabase's own CA, which Node does not trust by
 * default. With DATABASE_CA_CERT pointing at that certificate (downloadable from the Supabase
 * dashboard) the connection is encrypted and verified; without it, encrypted but not verified.
 */
function sslOptions(): pg.ClientConfig['ssl'] {
  const caFile = process.env.DATABASE_CA_CERT?.trim()
  if (caFile) {
    // A relative path is read from the repo root, where .env lives, not from db/.
    const repoRoot = fileURLToPath(new URL('..', import.meta.url))
    return { ca: readFileSync(resolve(repoRoot, caFile), 'utf8'), rejectUnauthorized: true }
  }
  console.warn(
    'Warning: DATABASE_CA_CERT is not set, so the database connection is encrypted but the server ' +
      'is not verified. See .env.example to turn verification on.',
  )
  return { rejectUnauthorized: false }
}

/**
 * node-postgres lets ssl settings in the connection string override the ssl option above,
 * which would silently drop the CA check. TLS is always configured by sslOptions() instead.
 */
function withoutSslParams(connectionString: string): string {
  const url = new URL(connectionString)
  for (const key of ['sslmode', 'ssl', 'sslcert', 'sslkey', 'sslrootcert']) url.searchParams.delete(key)
  return url.toString()
}

async function printSummary(
  client: pg.Client,
  users: { email: string; role: Role; created: boolean }[],
): Promise<void> {
  const routes = await client.query<{ n: string }>('select count(*)::text as n from routes')
  const byStatus = await client.query<{ status: string; n: string }>(
    'select status, count(*)::text as n from trips group by status order by status',
  )
  const money = await client.query<{ revenue: string; cost: string; profit: string }>(
    `select coalesce(sum(revenue), 0)::text as revenue,
            coalesce(sum(operating_cost), 0)::text as cost,
            coalesce(sum(revenue - operating_cost), 0)::text as profit
     from trips where status = 'Completed'`,
  )
  const total = byStatus.rows.reduce((sum, r) => sum + Number(r.n), 0)
  const m = money.rows[0]!

  console.log('Database ready.')
  console.log(`  routes: ${routes.rows[0]!.n}`)
  console.log(`  trips:  ${total} (${byStatus.rows.map((r) => `${r.n} ${r.status}`).join(', ')})`)
  console.log(`  completed trips: revenue ${m.revenue}, operating cost ${m.cost}, profit ${m.profit}`)
  for (const u of users) {
    console.log(`  login:  ${u.email} (${u.role}, ${u.created ? 'created' : 'already existed, password and role refreshed'})`)
  }
}

main().catch((error: unknown) => {
  // Show the reason, never the connection string or keys.
  fail(error instanceof Error ? error.message : String(error))
})

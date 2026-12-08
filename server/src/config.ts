export interface Config {
  supabaseUrl: string
  databaseUrl: string
}

/** Settings the API needs at start-up. Stops early with a clear message if one is missing or wrong. */
export function readConfig(env: NodeJS.ProcessEnv = process.env): Config {
  return { supabaseUrl: readSupabaseUrl(env), databaseUrl: readDatabaseUrl(env) }
}

function readSupabaseUrl(env: NodeJS.ProcessEnv): string {
  const raw = env.SUPABASE_URL?.trim()
  if (!raw) {
    throw new Error('SUPABASE_URL is not set. Copy .env.example to .env (or set it in the host) and fill it in.')
  }
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    throw new Error('SUPABASE_URL is not valid: expected https://<project-ref>.supabase.co')
  }
  if (url.protocol !== 'https:') {
    throw new Error('SUPABASE_URL is not valid: it must start with https://')
  }
  return url.origin
}

/** The connection string holds the database password, so no message here ever repeats it. */
function readDatabaseUrl(env: NodeJS.ProcessEnv): string {
  const raw = env.DATABASE_URL?.trim()
  if (!raw) {
    throw new Error('DATABASE_URL is not set. Copy .env.example to .env (or set it in the host) and fill it in.')
  }
  let protocol: string
  try {
    protocol = new URL(raw).protocol
  } catch {
    throw new Error('DATABASE_URL is not valid: expected postgresql://user:password@host:port/database')
  }
  if (protocol !== 'postgresql:' && protocol !== 'postgres:') {
    throw new Error('DATABASE_URL is not valid: it must start with postgresql://')
  }
  return raw
}

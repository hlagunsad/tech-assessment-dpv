/** Settings the API needs at start-up. Stops early with a clear message if one is missing or wrong. */
export function readConfig(env: NodeJS.ProcessEnv = process.env): { supabaseUrl: string } {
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
  return { supabaseUrl: url.origin }
}

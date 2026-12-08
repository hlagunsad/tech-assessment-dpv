/** Settings the API needs at start-up. Stops early with a clear message if one is missing. */
export function readConfig(env: NodeJS.ProcessEnv = process.env): { supabaseUrl: string } {
  const supabaseUrl = env.SUPABASE_URL?.trim()
  if (!supabaseUrl) {
    throw new Error('SUPABASE_URL is not set. Copy .env.example to .env (or set it in the host) and fill it in.')
  }
  return { supabaseUrl }
}

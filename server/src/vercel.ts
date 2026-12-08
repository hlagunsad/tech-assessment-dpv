import { buildApp } from './app.js'
import { createRemoteVerifier } from './auth/verify-token.js'
import { readConfig } from './config.js'
import { createPool } from './db.js'

// Entrypoint for Vercel: it runs the API from this default export as a function.
// Local runs use src/index.ts, which calls listen() instead.
// On Vercel, DATABASE_URL is Supabase's transaction pooler (the direct host is IPv6-only).
const { supabaseUrl, databaseUrl } = readConfig()
export default buildApp({ verifyToken: createRemoteVerifier(supabaseUrl), db: createPool(databaseUrl) })

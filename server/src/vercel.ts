import { buildApp } from './app.js'
import { createRemoteVerifier } from './auth/verify-token.js'
import { readConfig } from './config.js'

// Entrypoint for Vercel: it runs the API from this default export as a function.
// Local runs use src/index.ts, which calls listen() instead.
const { supabaseUrl } = readConfig()
export default buildApp({ verifyToken: createRemoteVerifier(supabaseUrl) })

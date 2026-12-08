import { buildApp } from './app.js'
import { createRemoteVerifier } from './auth/verify-token.js'
import { readConfig } from './config.js'
import { createPool } from './db.js'

const { supabaseUrl, databaseUrl } = readConfig()
const port = Number(process.env.PORT ?? 3000)

buildApp({ verifyToken: createRemoteVerifier(supabaseUrl), db: createPool(databaseUrl) }).listen(port, () => {
  console.log(`API listening on http://localhost:${port}`)
})

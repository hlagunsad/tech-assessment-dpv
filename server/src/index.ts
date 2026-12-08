import { buildApp } from './app.js'
import { createRemoteVerifier } from './auth/verify-token.js'
import { readConfig } from './config.js'

const { supabaseUrl } = readConfig()
const port = Number(process.env.PORT ?? 3000)

buildApp({ verifyToken: createRemoteVerifier(supabaseUrl) }).listen(port, () => {
  console.log(`API listening on http://localhost:${port}`)
})

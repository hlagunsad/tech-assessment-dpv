import { buildApp } from './app.js'

// Entrypoint for Vercel: it runs the API from this default export as a function.
// Local runs use src/index.ts, which calls listen() instead.
export default buildApp()

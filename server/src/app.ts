import express from 'express'
import type { Express } from 'express'
import { healthRouter } from './routes/health.js'

/**
 * Builds the Express app without starting a server, so tests can call it
 * directly through Supertest.
 */
export function buildApp(): Express {
  const app = express()
  app.disable('x-powered-by')
  app.use(express.json())

  app.use('/api', healthRouter)

  // Any /api address not matched above: same error shape as every other failure.
  app.use('/api', (req, res) => {
    res.status(404).json({
      error: { code: 'NOT_FOUND', message: `No API endpoint at ${req.method} ${req.originalUrl}` },
    })
  })

  return app
}

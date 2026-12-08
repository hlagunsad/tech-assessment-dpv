import express from 'express'
import type { Express } from 'express'
import { requireAuth } from './auth/middleware.js'
import type { VerifyToken } from './auth/verify-token.js'
import type { Db } from './db.js'
import { errorHandler, sendError } from './http-errors.js'
import { dashboardRouter } from './routes/dashboard.js'
import { healthRouter } from './routes/health.js'
import { meRouter } from './routes/me.js'
import { routesRouter } from './routes/routes.js'
import { tripsRouter } from './routes/trips.js'

export interface AppOptions {
  /** Checks a Supabase access token. Passed in so tests can use their own keys. */
  verifyToken: VerifyToken
  /** The database. Passed in so tests can use an in-process Postgres instead of Supabase. */
  db: Db
}

/**
 * Builds the Express app without starting a server, so tests can call it
 * directly through Supertest.
 */
export function buildApp({ verifyToken, db }: AppOptions): Express {
  const app = express()
  app.disable('x-powered-by')

  // Public.
  app.use('/api', healthRouter)

  // Everything below needs a sign-in (default deny): a new route cannot be left open by mistake.
  // The sign-in is checked before the body is read, so signed-out callers get 401 and no parsing.
  app.use('/api', requireAuth(verifyToken))
  app.use(express.json())
  app.use('/api', meRouter)
  app.use('/api', tripsRouter(db))
  app.use('/api', routesRouter(db))
  app.use('/api', dashboardRouter(db))

  // Any /api address not matched above. Only reached when signed in.
  app.use('/api', (req, res) => {
    sendError(res, 404, 'NOT_FOUND', `No API endpoint at ${req.method} ${req.originalUrl}`)
  })

  app.use(errorHandler)
  return app
}

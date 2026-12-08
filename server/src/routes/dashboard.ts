import { Router } from 'express'
import type { Db } from '../db.js'
import { logEvent } from '../log.js'
import { getDashboard } from '../services/dashboardService.js'

/**
 * GET /api/dashboard: the five totals and the revenue and cost by route. Any signed-in role.
 * Each request leaves one log line with how long it took (TAH-41). A failed query goes to the
 * shared error handler, which logs it in full and sends a plain message.
 */
export function dashboardRouter(db: Db): Router {
  const router = Router()
  router.get('/dashboard', async (req, res) => {
    const started = performance.now()
    const dashboard = await getDashboard(db)
    logEvent('dashboard.loaded', { by: req.user!.email, ms: Math.round(performance.now() - started) })
    res.json(dashboard)
  })
  return router
}

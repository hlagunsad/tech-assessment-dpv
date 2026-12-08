import { Router } from 'express'
import type { Db } from '../db.js'
import { listRoutes } from '../services/tripsService.js'

/** GET /api/routes: the bus routes a trip can run on, for the Add trip form. Any signed-in role. */
export function routesRouter(db: Db): Router {
  const router = Router()
  router.get('/routes', async (_req, res) => {
    res.json({ routes: await listRoutes(db) })
  })
  return router
}

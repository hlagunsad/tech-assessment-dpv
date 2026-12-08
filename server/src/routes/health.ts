import { Router } from 'express'

/** GET /health: a cheap check that the API process is up. No database call. */
export const healthRouter = Router()

healthRouter.get('/health', (_req, res) => {
  res.json({ status: 'ok' })
})

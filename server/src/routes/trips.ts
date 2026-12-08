import { Router } from 'express'
import { requireRole } from '../auth/middleware.js'
import type { Db } from '../db.js'
import { logEvent } from '../log.js'
import { createTripBody, listQuery, parse, statusBody, tripIdParams } from '../schemas/trip.js'
import { createTrip, listTrips, updateTripStatus } from '../services/tripsService.js'

/**
 * /api/trips. Reading is for any signed-in role; writing is Admin only, refused with 403 before the
 * input is checked or the database is touched. Input rules live in schemas/trip.ts, SQL in
 * services/tripsService.ts; refusals become the shared error shape in http-errors.ts.
 */
export function tripsRouter(db: Db): Router {
  const router = Router()

  router.get('/trips', async (req, res) => {
    const { status } = parse(listQuery, req.query)
    res.json({ trips: await listTrips(db, status) })
  })

  router.post('/trips', requireRole('admin'), async (req, res) => {
    const input = parse(createTripBody, req.body, 'Send the trip as a JSON object.')
    const trip = await createTrip(db, input)
    logEvent('trip.created', { by: req.user!.email, tripCode: trip.tripCode })
    res.status(201).json({ trip })
  })

  router.patch('/trips/:id/status', requireRole('admin'), async (req, res) => {
    const { id } = parse(tripIdParams, req.params)
    const { status } = parse(statusBody, req.body, 'Send the status as a JSON object.')
    const trip = await updateTripStatus(db, id, status)
    logEvent('trip.status_changed', { by: req.user!.email, tripCode: trip.tripCode, status: trip.status })
    res.json({ trip })
  })

  return router
}

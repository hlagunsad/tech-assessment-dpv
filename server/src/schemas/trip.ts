import { z } from 'zod'
import { ValidationError, type FieldErrors } from '../http-errors.js'

// The rules for trips. The server is the source of truth; the database CHECK constraints in
// db/schema.sql back them up, and the client form only mirrors the basics.

export const TRIP_STATUSES = ['Scheduled', 'Completed', 'Cancelled'] as const
export type TripStatus = (typeof TRIP_STATUSES)[number]

const MESSAGES = {
  tripDate: 'Enter a date as YYYY-MM-DD.',
  routeId: 'Choose a route.',
  driverName: "Enter the driver's name (up to 100 characters).",
  passengers: 'Enter a whole number from 0 to 100.',
  money: 'Enter an amount of 0 or more, with at most 2 decimals.',
  status: 'Choose Scheduled, Completed or Cancelled.',
  tripId: 'This is not a trip id.',
  notAllowed: 'This field cannot be set.',
} as const

const status = z.enum(TRIP_STATUSES, { error: MESSAGES.status })

/**
 * Money is checked as text, never as a float: 0 or more, at most 2 decimals, at most 99,999,999.99
 * (numeric(10, 2) in the database). A JSON number is accepted and turned into its text first, so a
 * float with rounding noise (0.30000000000000004) or an exponent (1e+21) is refused, not rounded.
 */
const money = z
  .union([z.number(), z.string()], { error: MESSAGES.money })
  .transform(String)
  .pipe(z.string().regex(/^\d{1,8}(\.\d{1,2})?$/, { error: MESSAGES.money }))

/** POST /api/trips. Strict: a caller cannot set id, tripCode or anything else not listed here. */
export const createTripBody = z.strictObject({
  tripDate: z.iso.date({ error: MESSAGES.tripDate }),
  routeId: z.uuid({ error: MESSAGES.routeId }),
  driverName: z
    .string({ error: MESSAGES.driverName })
    .trim()
    .min(1, { error: MESSAGES.driverName })
    .max(100, { error: MESSAGES.driverName }),
  passengers: z
    .number({ error: MESSAGES.passengers })
    .int({ error: MESSAGES.passengers })
    .min(0, { error: MESSAGES.passengers })
    .max(100, { error: MESSAGES.passengers }),
  revenue: money,
  operatingCost: money,
  status: status.default('Scheduled'),
})
export type CreateTripInput = z.infer<typeof createTripBody>

/** PATCH /api/trips/:id/status */
export const statusBody = z.strictObject({ status })
export const tripIdParams = z.object({ id: z.uuid({ error: MESSAGES.tripId }) })

/** GET /api/trips?status=. Other query parameters are ignored; a repeated status is refused. */
export const listQuery = z.object({ status: status.optional() })

/**
 * Checks a value against a schema. On failure throws a ValidationError naming each field at fault,
 * with one plain message per field. `bodyMessage` is used when the body as a whole is wrong.
 */
export function parse<S extends z.ZodType>(schema: S, value: unknown, bodyMessage = 'Send a JSON object.'): z.infer<S> {
  const result = schema.safeParse(value)
  if (result.success) return result.data

  const fields: FieldErrors = {}
  for (const issue of result.error.issues) {
    if (issue.code === 'unrecognized_keys') {
      for (const key of issue.keys) fields[key] ??= MESSAGES.notAllowed
      continue
    }
    const field = issue.path.length > 0 ? String(issue.path[0]) : 'body'
    fields[field] ??= field === 'body' ? bodyMessage : issue.message
  }
  throw new ValidationError(fields)
}

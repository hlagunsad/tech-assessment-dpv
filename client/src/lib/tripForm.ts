import { z } from 'zod'
import { TRIP_STATUSES } from '@/types/trip'

// The Add trip form's rules: a copy of the basics in server/src/schemas/trip.ts, so a mistake shows
// next to its field before anything is sent. The server checks every rule again and stays the source
// of truth; its messages, where the wording fits the control, are the same as these.

const MESSAGES = {
  tripDate: 'Choose the trip date.', // the control is a date picker, so the server's "YYYY-MM-DD" wording doesn't fit
  routeId: 'Choose a route.',
  driverName: "Enter the driver's name (up to 100 characters).",
  passengers: 'Enter a whole number from 0 to 100.',
  money: 'Enter an amount of 0 or more, with at most 2 decimals.',
  status: 'Choose Scheduled, Completed or Cancelled.',
} as const

/** Money stays text from the field to the API: 0 or more, at most 2 decimals, at most 99,999,999.99. */
const money = z.string().trim().regex(/^\d{1,8}(\.\d{1,2})?$/, { error: MESSAGES.money })

/** Every field is text while it is being typed; Passengers comes out as a number for the API. */
export const tripFormSchema = z.object({
  tripDate: z.iso.date({ error: MESSAGES.tripDate }),
  routeId: z.string().min(1, { error: MESSAGES.routeId }),
  driverName: z.string().trim().min(1, { error: MESSAGES.driverName }).max(100, { error: MESSAGES.driverName }),
  passengers: z
    .string()
    .trim()
    .regex(/^\d{1,3}$/, { error: MESSAGES.passengers })
    .transform(Number)
    .pipe(z.number().max(100, { error: MESSAGES.passengers })),
  revenue: money,
  operatingCost: money,
  status: z.enum(TRIP_STATUSES, { error: MESSAGES.status }),
})

/** What the form holds while it is being filled in. */
export type TripFormInput = z.input<typeof tripFormSchema>
/** What the form gives once every rule passes: the body of POST /api/trips. */
export type TripFormOutput = z.output<typeof tripFormSchema>

export const emptyTripForm: TripFormInput = {
  tripDate: '',
  routeId: '',
  driverName: '',
  passengers: '',
  revenue: '',
  operatingCost: '',
  status: 'Scheduled',
}

/** The form's field names, to tell the server's field errors apart from anything else it names. */
export const TRIP_FORM_FIELDS = Object.keys(emptyTripForm) as Array<keyof TripFormInput>

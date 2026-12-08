/** The three trip statuses, in the order screens list them. Matches the database CHECK in db/schema.sql. */
export const TRIP_STATUSES = ['Scheduled', 'Completed', 'Cancelled'] as const

export type TripStatus = (typeof TRIP_STATUSES)[number]

/** A trip as the API sends it. Money and the date are text, exactly as stored: never floats or Date objects. */
export type Trip = {
  id: string
  tripCode: string // TRP-0001
  tripDate: string // YYYY-MM-DD
  routeId: string
  routeName: string
  driverName: string
  passengers: number
  revenue: string // "1140.75"
  operatingCost: string
  status: TripStatus
}

/** A bus route a trip can run on. */
export type Route = { id: string; name: string }

/** What POST /api/trips takes. The server checks every rule again and gives the trip its code. */
export type NewTrip = {
  tripDate: string
  routeId: string
  driverName: string
  passengers: number
  revenue: string
  operatingCost: string
  status: TripStatus
}

/** The status a text names, or undefined if it names none (an address typed by hand, say). */
export function toTripStatus(value: string | null): TripStatus | undefined {
  return TRIP_STATUSES.find((status) => status === value)
}

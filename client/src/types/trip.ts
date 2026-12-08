/** The three trip statuses, in the order screens list them. Matches the database CHECK in db/schema.sql. */
export const TRIP_STATUSES = ['Scheduled', 'Completed', 'Cancelled'] as const

export type TripStatus = (typeof TRIP_STATUSES)[number]

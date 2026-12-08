import type { Db } from '../db.js'
import { NotFoundError, ValidationError } from '../http-errors.js'
import type { CreateTripInput, TripStatus } from '../schemas/trip.js'

/** A trip as the API sends it. Money and the date are text, exactly as stored. */
export interface Trip {
  id: string
  tripCode: string
  tripDate: string // YYYY-MM-DD
  routeId: string
  routeName: string
  driverName: string
  passengers: number
  revenue: string // "1140.75"
  operatingCost: string
  status: TripStatus
}

export interface Route {
  id: string
  name: string
}

// Every query below takes its values as parameters ($1, $2 …); nothing is ever pasted into the SQL.
// The date is turned into text by the database (::text): node-postgres would otherwise make it a
// JavaScript Date at local midnight, which can shift the day. Money needs no cast: both node-postgres
// and PGlite already return numeric values as exact text ("1140.75"), never as floats.
const TRIP_COLUMNS = `
  t.id,
  t.trip_code       as "tripCode",
  t.trip_date::text as "tripDate",
  t.route_id        as "routeId",
  r.name            as "routeName",
  t.driver_name     as "driverName",
  t.passengers,
  t.revenue,
  t.operating_cost  as "operatingCost",
  t.status`

/** Every trip, or those with one status; newest date first. */
export async function listTrips(db: Db, status?: TripStatus): Promise<Trip[]> {
  const { rows } = await db.query(
    `select ${TRIP_COLUMNS}
     from trips t
     join routes r on r.id = t.route_id
     where ($1::text is null or t.status = $1)
     order by t.trip_date desc, t.created_at desc, t.trip_code desc`,
    [status ?? null],
  )
  return rows as Trip[]
}

/** Saves a new trip; the database gives it the next TRP code. Returns it with its route name. */
export async function createTrip(db: Db, input: CreateTripInput): Promise<Trip> {
  try {
    const { rows } = await db.query(
      `with inserted as (
         insert into trips (trip_date, route_id, driver_name, passengers, revenue, operating_cost, status)
         values ($1, $2, $3, $4, $5, $6, $7)
         returning *
       )
       select ${TRIP_COLUMNS}
       from inserted t
       join routes r on r.id = t.route_id`,
      [input.tripDate, input.routeId, input.driverName, input.passengers, input.revenue, input.operatingCost, input.status],
    )
    return rows[0] as Trip
  } catch (error) {
    // 23503 foreign_key_violation: the only foreign key on trips is the route.
    if ((error as { code?: unknown }).code === '23503') {
      throw new ValidationError({ routeId: 'No route with this id.' })
    }
    throw error
  }
}

/** Sets a trip's status (any status may move to any other). Throws NotFoundError for an unknown id. */
export async function updateTripStatus(db: Db, id: string, status: TripStatus): Promise<Trip> {
  const { rows } = await db.query(
    `with updated as (
       update trips set status = $2 where id = $1
       returning *
     )
     select ${TRIP_COLUMNS}
     from updated t
     join routes r on r.id = t.route_id`,
    [id, status],
  )
  if (rows.length === 0) throw new NotFoundError('No trip with this id.')
  return rows[0] as Trip
}

/** Every route, sorted by name (for the Add trip form). */
export async function listRoutes(db: Db): Promise<Route[]> {
  const { rows } = await db.query('select id, name from routes order by name')
  return rows as Route[]
}

// Fictional sample data. No real customers, drivers, routes or companies.
// Ids and trip codes are fixed so the seed can tell what it already loaded,
// and so tests and docs can point at exact trips. Totals: docs/seed-totals.md.

export type TripStatus = 'Scheduled' | 'Completed' | 'Cancelled'

export interface SeedRoute {
  id: string
  name: string
}

export interface SeedTrip {
  id: string
  tripCode: string
  tripDate: string // YYYY-MM-DD, no time zone
  routeId: string
  driverName: string
  passengers: number
  revenue: string // money as exact decimal text, never a float
  operatingCost: string
  status: TripStatus
}

const ROUTE_A = '10000000-0000-4000-8000-000000000001'
const ROUTE_B = '10000000-0000-4000-8000-000000000002'
const ROUTE_C = '10000000-0000-4000-8000-000000000003'

export const seedRoutes: SeedRoute[] = [
  { id: ROUTE_A, name: 'Route A - Harbor Line' },
  { id: ROUTE_B, name: 'Route B - University Express' },
  { id: ROUTE_C, name: 'Route C - Airport Shuttle' },
]

function trip(
  n: number,
  tripDate: string,
  routeId: string,
  driverName: string,
  passengers: number,
  revenue: string,
  operatingCost: string,
  status: TripStatus,
): SeedTrip {
  const num = String(n).padStart(4, '0')
  return {
    id: `20000000-0000-4000-8000-00000000${num}`,
    tripCode: `TRP-${num}`,
    tripDate,
    routeId,
    driverName,
    passengers,
    revenue,
    operatingCost,
    status,
  }
}

// Completed trips are in the past, scheduled ones in the future (as of Dec 2026).
// Cancelled trips keep their planned amounts, so the dashboard has to leave them out.
export const seedTrips: SeedTrip[] = [
  trip(1, '2026-11-02', ROUTE_A, 'Maya Torres', 34, '1020.00', '640.00', 'Completed'),
  trip(2, '2026-11-04', ROUTE_B, 'Daniel Okafor', 48, '1440.00', '910.00', 'Completed'),
  trip(3, '2026-11-07', ROUTE_C, 'Priya Raman', 12, '1680.00', '1150.00', 'Completed'),
  trip(4, '2026-11-10', ROUTE_A, 'Leo Brennan', 30, '900.00', '580.00', 'Cancelled'),
  trip(5, '2026-11-13', ROUTE_B, 'Aiko Sato', 52, '1560.00', '980.00', 'Completed'),
  trip(6, '2026-11-18', ROUTE_C, 'Maya Torres', 9, '1350.00', '1020.00', 'Completed'),
  trip(7, '2026-11-21', ROUTE_A, 'Daniel Okafor', 41, '1230.00', '760.00', 'Completed'),
  trip(8, '2026-11-25', ROUTE_B, 'Priya Raman', 45, '1350.00', '870.00', 'Cancelled'),
  trip(9, '2026-11-28', ROUTE_C, 'Leo Brennan', 14, '1960.00', '1240.50', 'Completed'),
  trip(10, '2026-12-02', ROUTE_A, 'Aiko Sato', 38, '1140.75', '702.25', 'Completed'),
  trip(11, '2026-12-05', ROUTE_C, 'Daniel Okafor', 11, '1540.00', '1100.00', 'Cancelled'),
  trip(12, '2026-12-10', ROUTE_B, 'Maya Torres', 50, '1500.00', '940.00', 'Scheduled'),
  trip(13, '2026-12-12', ROUTE_A, 'Priya Raman', 36, '1080.00', '690.00', 'Scheduled'),
  trip(14, '2026-12-15', ROUTE_C, 'Aiko Sato', 13, '1820.00', '1180.00', 'Scheduled'),
  trip(15, '2026-12-19', ROUTE_B, 'Leo Brennan', 47, '1410.00', '905.00', 'Scheduled'),
]

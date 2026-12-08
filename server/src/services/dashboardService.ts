import type { Db } from '../db.js'

/** The five dashboard totals. Money counts completed trips only; Total trips counts every status. */
export interface DashboardTotals {
  totalTrips: number
  completedTrips: number
  revenue: string // "11380.75"
  expenses: string
  profit: string
}

/** One route's completed revenue and operating cost, for the chart. */
export interface RouteMoney {
  routeId: string
  routeName: string
  revenue: string
  operatingCost: string
}

export interface Dashboard {
  totals: DashboardTotals
  byRoute: RouteMoney[]
}

// All sums happen in Postgres on numeric, so no floating point ever touches money.
// Two casts matter:
// - count(*) is a bigint, which node-postgres returns as text; ::int makes it a number.
// - coalesce(sum(…), 0) is a bare 0 when nothing matches; ::numeric(14,2) makes every amount
//   two-decimal text ("0.00", "11380.75"). 14 digits leave room above the 10-digit column.
const TOTALS_SQL = `
  select
    count(*)::int                                                                 as "totalTrips",
    (count(*) filter (where status = 'Completed'))::int                           as "completedTrips",
    coalesce(sum(revenue)        filter (where status = 'Completed'), 0)::numeric(14, 2) as "revenue",
    coalesce(sum(operating_cost) filter (where status = 'Completed'), 0)::numeric(14, 2) as "expenses",
    (coalesce(sum(revenue)        filter (where status = 'Completed'), 0)
     - coalesce(sum(operating_cost) filter (where status = 'Completed'), 0))::numeric(14, 2) as "profit"
  from trips`

// Every route appears, even with no completed trips (left join; the sums then come out as 0.00).
const BY_ROUTE_SQL = `
  select
    r.id   as "routeId",
    r.name as "routeName",
    coalesce(sum(t.revenue)        filter (where t.status = 'Completed'), 0)::numeric(14, 2) as "revenue",
    coalesce(sum(t.operating_cost) filter (where t.status = 'Completed'), 0)::numeric(14, 2) as "operatingCost"
  from routes r
  left join trips t on t.route_id = r.id
  group by r.id, r.name
  order by r.name`

/**
 * The dashboard numbers. The two queries take no input. They run one after the other, so a request
 * needs one database connection: sending them together took a second connection and was no faster
 * (about 0.9 s either way on a cold connection to Supabase, most of it opening the connection).
 */
export async function getDashboard(db: Db): Promise<Dashboard> {
  const totals = await db.query(TOTALS_SQL)
  const byRoute = await db.query(BY_ROUTE_SQL)
  return { totals: totals.rows[0] as DashboardTotals, byRoute: byRoute.rows as RouteMoney[] }
}

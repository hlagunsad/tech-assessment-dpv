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

// Everything comes from ONE statement, so the totals and the per-route figures always describe the
// same moment. (Two statements on a connection pool can run on different connections, and under
// Postgres' default isolation each statement sees its own moment: a status change landing between
// them would make the tiles and the chart disagree.)
//
// All sums happen in Postgres on numeric, so no floating point ever touches money. Two details:
// - count(*) is a bigint, which node-postgres returns as text; ::int makes it a number.
// - coalesce(sum(…), 0) is a bare 0 when nothing matches; round(…, 2) makes every amount two-decimal
//   text ("0.00", "11380.75") and, unlike a fixed-width cast, never overflows however large the sum.
//
// The totals sit on every route row (left join … on true keeps one row when there are no routes).
const DASHBOARD_SQL = `
  with totals as (
    select
      count(*)::int                                                         as total_trips,
      (count(*) filter (where status = 'Completed'))::int                   as completed_trips,
      coalesce(sum(revenue)        filter (where status = 'Completed'), 0)  as revenue,
      coalesce(sum(operating_cost) filter (where status = 'Completed'), 0)  as expenses
    from trips
  ),
  by_route as (
    select
      r.id   as route_id,
      r.name as route_name,
      round(coalesce(sum(t.revenue)        filter (where t.status = 'Completed'), 0), 2) as revenue,
      round(coalesce(sum(t.operating_cost) filter (where t.status = 'Completed'), 0), 2) as operating_cost
    from routes r
    left join trips t on t.route_id = r.id
    group by r.id, r.name
  )
  select
    totals.total_trips                             as "totalTrips",
    totals.completed_trips                         as "completedTrips",
    round(totals.revenue, 2)                       as "totalRevenue",
    round(totals.expenses, 2)                      as "totalExpenses",
    round(totals.revenue - totals.expenses, 2)     as "totalProfit",
    by_route.route_id                              as "routeId",
    by_route.route_name                            as "routeName",
    by_route.revenue                               as "routeRevenue",
    by_route.operating_cost                        as "routeOperatingCost"
  from totals
  left join by_route on true
  order by by_route.route_name`

interface DashboardRow {
  totalTrips: number
  completedTrips: number
  totalRevenue: string
  totalExpenses: string
  totalProfit: string
  routeId: string | null
  routeName: string | null
  routeRevenue: string | null
  routeOperatingCost: string | null
}

/** The dashboard numbers, from one statement that takes no input. */
export async function getDashboard(db: Db): Promise<Dashboard> {
  const rows = (await db.query(DASHBOARD_SQL)).rows as DashboardRow[]
  const first = rows[0]!
  return {
    totals: {
      totalTrips: first.totalTrips,
      completedTrips: first.completedTrips,
      revenue: first.totalRevenue,
      expenses: first.totalExpenses,
      profit: first.totalProfit,
    },
    byRoute: rows
      .filter((row) => row.routeId !== null)
      .map((row) => ({
        routeId: row.routeId!,
        routeName: row.routeName!,
        revenue: row.routeRevenue!,
        operatingCost: row.routeOperatingCost!,
      })),
  }
}

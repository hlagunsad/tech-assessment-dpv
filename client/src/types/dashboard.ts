/** The five totals. Money counts completed trips only; Total trips counts every status. */
export type DashboardTotals = {
  totalTrips: number
  completedTrips: number
  revenue: string // "11380.75": exact text, never a float
  expenses: string
  profit: string
}

/** One route's completed revenue and operating cost. Every route is listed, even at 0.00. */
export type RouteMoney = {
  routeId: string
  routeName: string
  revenue: string
  operatingCost: string
}

/** What GET /api/dashboard sends. */
export type Dashboard = { totals: DashboardTotals; byRoute: RouteMoney[] }

import { cn } from 'cn'
import { Link } from 'react-router'
import { Notice } from '@/components/features/Notice'
import { RouteChart } from '@/components/features/RouteChart'
import { StatTile } from '@/components/features/StatTile'
import { Button, buttonVariants } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useDashboard } from '@/hooks/useDashboard'
import { formatUsd } from '@/lib/format'

/**
 * Dashboard: five totals and the revenue and cost by route, the same for Admin and Viewer.
 * The server does every sum (money from completed trips only); this page only shows the results.
 * A failed load shows the reason and Retry, never a row of zeros that would look real.
 */
export function DashboardPage() {
  const { state, retry } = useDashboard()

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold">Dashboard</h1>
        <p className="text-sm text-muted-foreground">Money counts completed trips only.</p>
      </div>

      {state.kind === 'loading' && <Placeholder />}

      {state.kind === 'error' && (
        <Notice role="alert">
          <p className="text-destructive">{state.message}</p>
          <Button variant="outline" onClick={retry}>
            Retry
          </Button>
        </Notice>
      )}

      {state.kind === 'ready' && state.dashboard.totals.totalTrips === 0 && (
        <Notice>
          <p>No trips yet.</p>
          <Link to="/trips" className={buttonVariants({ variant: 'outline' })}>
            Go to Trips
          </Link>
        </Notice>
      )}

      {state.kind === 'ready' && state.dashboard.totals.totalTrips > 0 && (
        <>
          <dl className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            <StatTile label="Total trips" value={String(state.dashboard.totals.totalTrips)} />
            <StatTile label="Completed trips" value={String(state.dashboard.totals.completedTrips)} />
            <StatTile label="Total revenue" value={formatUsd(state.dashboard.totals.revenue)} />
            <StatTile label="Operating expenses" value={formatUsd(state.dashboard.totals.expenses)} />
            {/* Spans both columns on a phone, so five tiles don't leave a gap. */}
            <StatTile label="Total profit" value={formatUsd(state.dashboard.totals.profit)} className="col-span-2 lg:col-span-1" />
          </dl>
          <RouteChart byRoute={state.dashboard.byRoute} />
        </>
      )}
    </div>
  )
}

/** The page's shape while the numbers load: grey tiles and a grey chart, no figures. */
function Placeholder() {
  return (
    <div aria-busy="true" className="flex flex-col gap-6">
      <p className="sr-only">Loading the dashboard…</p>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {Array.from({ length: 5 }, (_, index) => (
          <Skeleton key={index} className={cn('h-22 rounded-lg', index === 4 && 'col-span-2 lg:col-span-1')} />
        ))}
      </div>
      <Skeleton className="h-96 rounded-lg" />
    </div>
  )
}

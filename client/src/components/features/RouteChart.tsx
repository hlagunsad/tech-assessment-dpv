import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
  type XAxisTickContentProps,
} from 'recharts'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatUsdTick, routeNameLines, TICK_CHAR_WIDTH } from '@/lib/chart'
import { formatUsd } from '@/lib/format'
import type { RouteMoney } from '@/types/dashboard'

// The two series, in a fixed order with fixed colours: revenue in the accent blue, operating cost
// in amber (both checked for contrast in TAH-12, see tokens.css). Text never takes these colours.
const SERIES = [
  { key: 'revenue', name: 'Revenue', color: 'var(--color-chart-1)', swatch: 'bg-chart-1' },
  { key: 'operatingCost', name: 'Operating cost', color: 'var(--color-chart-2)', swatch: 'bg-chart-2' },
] as const

/** One group of columns. The heights need numbers; every value shown is read from `route`, the exact text. */
type Row = { route: RouteMoney; routeName: string; revenue: number; operatingCost: number }

const CHART_HEIGHT = 280

/**
 * Revenue and operating cost for each route (completed trips only), as pairs of columns. A legend
 * names the two series, the tooltip (hover, or the arrow keys once the chart has focus) gives the
 * exact amounts, and "Show the numbers" lists every value as a table, for anyone who can't or
 * doesn't want to read the chart.
 */
export function RouteChart({ byRoute }: { byRoute: RouteMoney[] }) {
  const rows: Row[] = byRoute.map((route) => ({
    route,
    routeName: route.routeName,
    revenue: Number(route.revenue),
    operatingCost: Number(route.operatingCost),
  }))

  return (
    <figure aria-labelledby="route-chart-title" className="flex flex-col gap-4 rounded-lg border bg-card p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
        <h2 id="route-chart-title" className="text-base font-semibold">
          Revenue and operating cost by route
        </h2>
        <ul aria-label="Legend" className="flex gap-4 text-sm text-muted-foreground">
          {SERIES.map((series) => (
            <li key={series.key} className="flex items-center gap-1.5">
              <span aria-hidden className={`size-2.5 rounded-[2px] ${series.swatch}`} />
              {series.name}
            </li>
          ))}
        </ul>
      </div>

      <ResponsiveContainer width="100%" height={CHART_HEIGHT} initialDimension={{ width: 600, height: CHART_HEIGHT }}>
        <BarChart data={rows} barGap={2} barCategoryGap="30%" margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--color-border)" />
          <XAxis
            dataKey="routeName"
            interval={0}
            height={60}
            tick={RouteNameTick}
            tickLine={false}
            axisLine={{ stroke: 'var(--color-border)' }}
          />
          <YAxis
            width={64}
            // Whole-dollar steps only: the labels show no cents, so a step of $0.50 would repeat a label.
            allowDecimals={false}
            tickFormatter={formatUsdTick}
            tick={{ fill: 'var(--color-muted-foreground)', fontSize: 12 }}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip content={RouteTooltip} cursor={{ fill: 'var(--color-muted)', opacity: 0.6 }} />
          {SERIES.map((series) => (
            <Bar
              key={series.key}
              dataKey={series.key}
              name={series.name}
              fill={series.color}
              maxBarSize={24}
              radius={[4, 4, 0, 0]}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>

      <details className="text-sm">
        <summary className="w-fit cursor-pointer text-muted-foreground hover:text-foreground">Show the numbers</summary>
        <Table className="mt-2 tabular-nums">
          <TableHeader>
            <TableRow>
              <TableHead>Route</TableHead>
              <TableHead className="text-right">Revenue</TableHead>
              <TableHead className="text-right">Operating cost</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {byRoute.map((route) => (
              <TableRow key={route.routeId}>
                <TableCell>{route.routeName}</TableCell>
                <TableCell className="text-right">{formatUsd(route.revenue)}</TableCell>
                <TableCell className="text-right">{formatUsd(route.operatingCost)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </details>
    </figure>
  )
}

/**
 * A route name under its columns. Each route gets an equal share of the axis; the name wraps to fit
 * that share (less 8px of air), so on a phone the names stack instead of running into each other.
 */
function RouteNameTick({ x, y, payload, width, visibleTicksCount }: XAxisTickContentProps) {
  const room = Number(width) / visibleTicksCount - 8
  const maxChars = Number.isFinite(room) ? Math.floor(room / TICK_CHAR_WIDTH) : Infinity
  return (
    <text x={x} y={y} textAnchor="middle" fill="var(--color-muted-foreground)" fontSize={12}>
      {routeNameLines(String(payload.value), maxChars).map((line, index) => (
        <tspan key={index} x={x} dy={index === 0 ? 12 : 14}>
          {line}
        </tspan>
      ))}
    </text>
  )
}

/** The exact amounts for one route: the value first and strong, the series name after it. */
function RouteTooltip({ active, payload }: TooltipContentProps) {
  const row = payload?.[0]?.payload as Row | undefined
  if (!active || !row) return null
  return (
    <div className="rounded-lg border bg-popover px-3 py-2 text-sm text-popover-foreground shadow-md">
      <p className="mb-1 text-muted-foreground">{row.route.routeName}</p>
      <ul className="flex flex-col gap-1">
        {SERIES.map((series) => (
          <li key={series.key} className="flex items-center gap-2">
            <span aria-hidden className="h-0.5 w-3 rounded-full" style={{ background: series.color }} />
            <span className="font-semibold tabular-nums">{formatUsd(row.route[series.key])}</span>
            <span className="text-muted-foreground">{series.name}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

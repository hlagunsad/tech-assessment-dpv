import { Loader2Icon } from 'lucide-react'
import { StatusBadge } from '@/components/features/StatusBadge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatUsd } from '@/lib/format'
import { TRIP_STATUSES, type Trip, type TripStatus } from '@/types/trip'

const COLUMNS = ['Trip ID', 'Date', 'Route', 'Driver', 'Passengers', 'Revenue', 'Operating cost', 'Status'] as const
// Numbers line up on the right so their digits stack.
const NUMERIC = new Set<string>(['Passengers', 'Revenue', 'Operating cost'])
const PLACEHOLDER_ROWS = 5

const statusItems = Object.fromEntries(TRIP_STATUSES.map((status) => [status, status]))

/** For an Admin: a status control on each row. */
type StatusEditing = {
  onStatusChange: (trip: Trip, status: TripStatus) => void
  /** Trips whose change is still being saved. */
  saving: ReadonlySet<string>
}

type TripsTableProps =
  | { loading: true; trips?: undefined; editing?: undefined }
  | { loading?: false; trips: Trip[]; editing?: StatusEditing }

/**
 * The trips table: eight columns, one row per trip. While loading it shows placeholder rows under the
 * real header, so the page doesn't jump when the rows arrive. On a phone the table scrolls sideways
 * inside its card; the page itself never does. With `editing` (Admin), each row gets a status control;
 * without it (Viewer), the status is a label only.
 */
export function TripsTable({ loading, trips, editing }: TripsTableProps) {
  return (
    <div className="rounded-lg border bg-card">
      <Table aria-label="Trips" aria-busy={loading || undefined} className="tabular-nums">
        {loading && <TableCaption className="sr-only">Loading trips…</TableCaption>}
        <TableHeader className="bg-muted">
          <TableRow>
            {COLUMNS.map((column) => (
              <TableHead key={column} className={NUMERIC.has(column) ? 'text-right' : undefined}>
                {column}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {loading
            ? Array.from({ length: PLACEHOLDER_ROWS }, (_, row) => (
                <TableRow key={row} aria-hidden>
                  {COLUMNS.map((column) => (
                    <TableCell key={column}>
                      <Skeleton className="h-4 w-full min-w-12" />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            : trips.map((trip) => (
                <TableRow key={trip.id}>
                  <TableCell className="font-medium">{trip.tripCode}</TableCell>
                  {/* Shown exactly as stored. Never through new Date(): that reads "2026-12-02" as UTC
                      midnight, which is still December 1 in the Americas. */}
                  <TableCell>{trip.tripDate}</TableCell>
                  <TableCell>{trip.routeName}</TableCell>
                  <TableCell>{trip.driverName}</TableCell>
                  <TableCell className="text-right">{trip.passengers}</TableCell>
                  <TableCell className="text-right">{formatUsd(trip.revenue)}</TableCell>
                  <TableCell className="text-right">{formatUsd(trip.operatingCost)}</TableCell>
                  <TableCell>
                    {editing ? <StatusControl trip={trip} editing={editing} /> : <StatusBadge status={trip.status} />}
                  </TableCell>
                </TableRow>
              ))}
        </TableBody>
      </Table>
    </div>
  )
}

/** The status of one trip as a dropdown, with a spinner while a change is being saved. */
function StatusControl({ trip, editing }: { trip: Trip; editing: StatusEditing }) {
  const busy = editing.saving.has(trip.id)
  return (
    <div className="flex items-center gap-2">
      <Select
        items={statusItems}
        value={trip.status}
        onValueChange={(next) => {
          if (next && next !== trip.status) editing.onStatusChange(trip, next as TripStatus)
        }}
        // Read-only, not disabled, while saving: a disabled button loses the keyboard focus, and the
        // next Tab would start again from the top of the page.
        readOnly={busy}
      >
        <SelectTrigger size="sm" aria-label={`Status for ${trip.tripCode}`} className="w-36">
          <SelectValue>{(value: TripStatus) => <StatusBadge status={value} />}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          {TRIP_STATUSES.map((status) => (
            <SelectItem key={status} value={status}>
              {status}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {busy && (
        <span className="flex items-center text-muted-foreground">
          <Loader2Icon aria-hidden className="size-4 animate-spin" />
          <span className="sr-only">Saving…</span>
        </span>
      )}
    </div>
  )
}

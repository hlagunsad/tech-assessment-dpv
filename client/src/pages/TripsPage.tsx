import type { ReactNode } from 'react'
import { useSearchParams } from 'react-router'
import { AddTripDialog } from '@/components/features/AddTripDialog'
import { StatusFilter } from '@/components/features/StatusFilter'
import { TripsTable } from '@/components/features/TripsTable'
import { Button } from '@/components/ui/button'
import { toast } from '@/components/ui/toast'
import { useAuth } from '@/hooks/useAuth'
import { useTrips } from '@/hooks/useTrips'
import { tripCount } from '@/lib/format'
import { toTripStatus, type Trip, type TripStatus } from '@/types/trip'

/**
 * Trips: every trip in one table, filtered by status. The filter lives in the address (?status=Completed)
 * so a filtered page survives a reload and can be shared; a value that isn't one of the three statuses
 * counts as no filter and is never sent to the API.
 *
 * An Admin also gets Add trip. Leaving it out for a Viewer only shapes the screen: the API checks the
 * role on every write and refuses a Viewer with 403 regardless.
 */
export function TripsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const status = toTripStatus(searchParams.get('status'))
  const { state, retry, addTrip, saving, changeStatus } = useTrips(status)
  const isAdmin = useAuth().me?.role === 'admin'

  function showStatus(next: TripStatus | undefined) {
    setSearchParams(next ? { status: next } : {})
  }

  function handleAdded(trip: Trip) {
    const shown = status === undefined || trip.status === status
    if (shown) addTrip(trip)
    toast.add({
      type: 'success',
      title: `${trip.tripCode} added`,
      description: shown ? undefined : `It isn't shown because the list is filtered to ${status}.`,
    })
  }

  async function handleStatusChange(trip: Trip, next: TripStatus) {
    const result = await changeStatus(trip, next)
    if (result.ok) {
      toast.add({ type: 'success', title: `${trip.tripCode} is now ${result.trip.status}` })
    } else {
      toast.add({ type: 'error', title: `Couldn't change ${trip.tripCode}`, description: result.message })
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="text-xl font-semibold">Trips</h1>
          {/* Kept one line tall while loading, so the page doesn't jump; read out when it changes. */}
          <p aria-live="polite" className="min-h-5 text-sm text-muted-foreground">
            {state.kind === 'ready' && state.trips.length > 0 ? tripCount(state.trips.length) : null}
          </p>
        </div>
        <div className="flex items-end gap-2">
          <StatusFilter value={status} onChange={showStatus} />
          {isAdmin && <AddTripDialog onAdded={handleAdded} />}
        </div>
      </div>

      {state.kind === 'loading' && <TripsTable loading />}

      {state.kind === 'error' && (
        <Notice role="alert">
          <p className="text-destructive">{state.message}</p>
          <Button variant="outline" onClick={retry}>
            Retry
          </Button>
        </Notice>
      )}

      {state.kind === 'ready' && state.trips.length === 0 && (
        <Notice>
          {status ? (
            <>
              <p>No trips match this filter.</p>
              <Button variant="outline" onClick={() => showStatus(undefined)}>
                Clear filter
              </Button>
            </>
          ) : (
            <>
              <p>No trips yet</p>
              {isAdmin && <p className="text-muted-foreground">Add the first one with Add trip.</p>}
            </>
          )}
        </Notice>
      )}

      {state.kind === 'ready' && state.trips.length > 0 && (
        <TripsTable trips={state.trips} editing={isAdmin ? { onStatusChange: handleStatusChange, saving } : undefined} />
      )}
    </div>
  )
}

/** A message in place of the table: empty, or failed to load. */
function Notice({ role, children }: { role?: 'alert'; children: ReactNode }) {
  return (
    <div role={role} className="flex flex-col items-center gap-3 rounded-lg border bg-card px-4 py-10 text-center text-sm">
      {children}
    </div>
  )
}

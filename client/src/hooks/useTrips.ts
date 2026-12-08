import { useCallback, useEffect, useState } from 'react'
import { messageFor } from '@/lib/api'
import { listTrips, setTripStatus } from '@/services/trips'
import type { Trip, TripStatus } from '@/types/trip'

/** How a status change ended: the trip as saved, or why it was not saved. */
export type StatusChange = { ok: true; trip: Trip } | { ok: false; message: string }

export type TripsState =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; trips: Trip[] }

/**
 * Loads the trips for one status (undefined = every trip) and reloads when the status changes.
 * Each answer is kept with the request it belongs to, so a late answer for an old filter is never shown:
 * while the latest request has no answer yet, the state is 'loading'. Same pattern as AuthProvider's `me`.
 */
export function useTrips(status: TripStatus | undefined) {
  const [attempt, setAttempt] = useState(0)
  const request = `${status ?? 'all'}#${attempt}`
  const [result, setResult] = useState<{ request: string; state: TripsState } | null>(null)
  // Trips whose status change is still being saved: their control is read-only until it ends.
  const [saving, setSaving] = useState<ReadonlySet<string>>(new Set())

  useEffect(() => {
    let cancelled = false
    listTrips(status).then(
      (trips) => {
        if (!cancelled) setResult({ request, state: { kind: 'ready', trips } })
      },
      (error: unknown) => {
        if (!cancelled) setResult({ request, state: { kind: 'error', message: messageFor(error) } })
      },
    )
    return () => {
      cancelled = true
    }
  }, [status, request])

  /** Asks again, after a failed load. */
  const retry = useCallback(() => setAttempt((n) => n + 1), [])

  /** Shows a trip the server just saved, without asking for the whole list again. */
  const addTrip = useCallback((trip: Trip) => {
    setResult((current) =>
      current?.state.kind === 'ready'
        ? { ...current, state: { kind: 'ready', trips: insertByDate(current.state.trips, trip) } }
        : current,
    )
  }, [])

  /** Changes one row's trip, leaving every other row as it is. */
  const updateRow = useCallback((id: string, update: (trip: Trip) => Trip) => {
    setResult((current) =>
      current?.state.kind === 'ready'
        ? { ...current, state: { kind: 'ready', trips: current.state.trips.map((trip) => (trip.id === id ? update(trip) : trip)) } }
        : current,
    )
  }, [])

  /**
   * Sets a trip's status. The row shows the new status at once and its control stays read-only until
   * the server answers. If the change is refused, only this row goes back to its old status, so a
   * change already saved on another row is never undone. The row stays in place even if its new status
   * no longer matches the filter; the next load sorts that out.
   */
  const changeStatus = useCallback(
    async (trip: Trip, next: TripStatus): Promise<StatusChange> => {
      const previous = trip.status
      updateRow(trip.id, (row) => ({ ...row, status: next }))
      setSaving((ids) => new Set(ids).add(trip.id))
      try {
        const saved = await setTripStatus(trip.id, next)
        updateRow(trip.id, () => saved)
        return { ok: true, trip: saved }
      } catch (error) {
        updateRow(trip.id, (row) => ({ ...row, status: previous }))
        return { ok: false, message: messageFor(error) }
      } finally {
        setSaving((ids) => {
          const left = new Set(ids)
          left.delete(trip.id)
          return left
        })
      }
    },
    [updateRow],
  )

  const state: TripsState = result?.request === request ? result.state : { kind: 'loading' }
  return { state, retry, addTrip, saving, changeStatus }
}

/**
 * Puts a new trip where the server would list it: newest date first and, within a date, newest first.
 * So it goes before the first trip on the same day or earlier. Dates are YYYY-MM-DD text, which
 * sorts the same way as the dates themselves.
 */
function insertByDate(trips: Trip[], trip: Trip): Trip[] {
  const at = trips.findIndex((other) => other.tripDate <= trip.tripDate)
  return at === -1 ? [...trips, trip] : [...trips.slice(0, at), trip, ...trips.slice(at)]
}

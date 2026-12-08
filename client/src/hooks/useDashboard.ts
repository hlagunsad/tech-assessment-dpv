import { useCallback, useEffect, useState } from 'react'
import { messageFor } from '@/lib/api'
import { getDashboard } from '@/services/dashboard'
import type { Dashboard } from '@/types/dashboard'

export type DashboardState =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; dashboard: Dashboard }

/**
 * Loads the dashboard numbers each time the page is shown, so a trip completed meanwhile is counted.
 * Each answer is kept with the attempt it belongs to (the same pattern as useTrips), so Retry shows
 * the placeholders again rather than the old error.
 */
export function useDashboard() {
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState<{ attempt: number; state: DashboardState } | null>(null)

  useEffect(() => {
    let cancelled = false
    getDashboard().then(
      (dashboard) => {
        if (!cancelled) setResult({ attempt, state: { kind: 'ready', dashboard } })
      },
      (error: unknown) => {
        if (!cancelled) setResult({ attempt, state: { kind: 'error', message: messageFor(error) } })
      },
    )
    return () => {
      cancelled = true
    }
  }, [attempt])

  /** Asks again, after a failed load. */
  const retry = useCallback(() => setAttempt((n) => n + 1), [])

  const state: DashboardState = result?.attempt === attempt ? result.state : { kind: 'loading' }
  return { state, retry }
}

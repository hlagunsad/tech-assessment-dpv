import { useEffect, useState } from 'react'
import { AppShell } from '@/components/layout/AppShell'
import { ApiError, apiFetch } from '@/lib/api'

type Me = { email: string; role: string }

type State = { kind: 'loading' } | { kind: 'ready'; me: Me } | { kind: 'failed'; message: string }

// Placeholder Dashboard (TAH-15): proves the access token reaches the API by asking who is signed in.
// The role shown is for display only; the server still decides every action. M3 replaces the body.
export function DashboardPage() {
  const [state, setState] = useState<State>({ kind: 'loading' })

  useEffect(() => {
    let cancelled = false
    apiFetch<Me>('/api/me').then(
      (me) => {
        if (!cancelled) setState({ kind: 'ready', me })
      },
      (error: unknown) => {
        const message = error instanceof ApiError ? error.message : 'Something went wrong. Please try again.'
        if (!cancelled) setState({ kind: 'failed', message })
      },
    )
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <AppShell>
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold">Dashboard</h1>
        {state.kind === 'loading' && <p className="text-sm text-muted-foreground">Loading…</p>}
        {state.kind === 'ready' && (
          <p className="text-sm text-muted-foreground">{`Signed in as ${state.me.email} (${state.me.role})`}</p>
        )}
        {state.kind === 'failed' && <p className="text-sm text-destructive">{state.message}</p>}
      </div>
    </AppShell>
  )
}

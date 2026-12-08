import { render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation, useNavigate } from 'react-router'
import { vi } from 'vitest'
import { AppRoutes } from '@/AppRoutes'
import { AuthProvider } from '@/components/features/AuthProvider'
import { apiFetch } from '@/lib/api'
import { fakeSession, startSignedInAs } from './fakeSupabase'

// Renders the whole app (session handling + routes) at an address, signed in or not.
// The calling test file must mock '@/lib/supabase' with fakeSupabase and '@/lib/api' with a vi.fn apiFetch.

export type Me = { email: string; role: 'admin' | 'viewer' }

export const admin: Me = { email: 'admin@example.test', role: 'admin' }
export const viewer: Me = { email: 'viewer@example.test', role: 'viewer' }

/** Shows the current address and offers a Back button, like the browser's. */
function BrowserProbe() {
  const location = useLocation()
  const navigate = useNavigate()
  return (
    <>
      {/* A plain div: an <output> element has the role "status", which would look like the expiry notice. */}
      <div data-testid="address">{location.pathname + location.search}</div>
      <button type="button" data-testid="browser-back" onClick={() => navigate(-1)}>
        browser back
      </button>
    </>
  )
}

type Options = {
  /** Who is signed in when the app starts; leave out for nobody. */
  as?: Me
  /** Earlier history entries, for Back-button tests. */
  history?: string[]
}

export function renderApp(address: string, { as, history = [] }: Options = {}) {
  startSignedInAs(as ? fakeSession(as.email) : null)
  if (as) vi.mocked(apiFetch).mockResolvedValue(as)

  const entries = [...history, address]
  const user = userEvent.setup()
  render(
    <MemoryRouter initialEntries={entries} initialIndex={entries.length - 1}>
      <AuthProvider>
        <AppRoutes />
        <BrowserProbe />
      </AuthProvider>
    </MemoryRouter>,
  )
  return { user }
}

import { render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation, useNavigate } from 'react-router'
import { vi } from 'vitest'
import { AppRoutes } from '@/AppRoutes'
import { AuthProvider } from '@/components/features/AuthProvider'
import { Toaster } from '@/components/ui/toast'
import { apiFetch } from '@/lib/api'
import { fakeSession, startSignedInAs } from './fakeSupabase'

// Renders the whole app (session handling + routes) at an address, signed in or not.
// The calling test file must mock '@/lib/supabase' with fakeSupabase and '@/lib/api' with a vi.fn apiFetch.

export type Me = { email: string; role: 'admin' | 'viewer' }

export const admin: Me = { email: 'admin@example.test', role: 'admin' }
export const viewer: Me = { email: 'viewer@example.test', role: 'viewer' }

/** One request the page sent, with its JSON body already read. */
export type ApiCall = { method: string; path: string; body: unknown }

/**
 * The fake API's answers, keyed by "METHOD /path?query" exactly as the page asks for it.
 * A value is sent back as is; a function is called with the request, and may return a promise
 * (one that never settles keeps the request pending) or throw (an ApiError, say) to fail it.
 */
export type FakeApi = Record<string, unknown>

/** The dashboard for the seed data (docs/seed-totals.md). */
export const seedDashboard = {
  totals: { totalTrips: 15, completedTrips: 8, revenue: '11380.75', expenses: '7402.75', profit: '3978.00' },
  byRoute: [
    { routeId: 'route-a', routeName: 'Route A - Harbor Line', revenue: '3390.75', operatingCost: '2102.25' },
    { routeId: 'route-b', routeName: 'Route B - University Express', revenue: '3000.00', operatingCost: '1890.00' },
    { routeId: 'route-c', routeName: 'Route C - Airport Shuttle', revenue: '4990.00', operatingCost: '3410.50' },
  ],
}

/** What the API answers when a test doesn't say otherwise: no trips, no routes, the seed dashboard. */
const defaultAnswers: FakeApi = {
  'GET /api/trips': { trips: [] },
  'GET /api/routes': { routes: [] },
  'GET /api/dashboard': seedDashboard,
}

/**
 * Makes the mocked apiFetch answer like the API: /api/me with `me` (unless `api` answers
 * 'GET /api/me' itself), anything else from `api` or the defaults above. An address with no answer
 * fails the request, naming it.
 */
export function fakeApi(me: Me, api: FakeApi = {}) {
  const answers = { ...defaultAnswers, ...api }
  vi.mocked(apiFetch).mockImplementation(async (path: string, init?: RequestInit) => {
    if (path === '/api/me' && !('GET /api/me' in api)) return me
    const call = toCall(path, init)
    const key = `${call.method} ${call.path}`
    if (!(key in answers)) throw new Error(`The fake API has no answer for ${key}`)
    const answer = answers[key]
    return typeof answer === 'function' ? answer(call) : answer
  })
}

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
  /** Answers for API calls other than /api/me (which answers with `as`). */
  api?: FakeApi
}

export function renderApp(address: string, { as, history = [], api = {} }: Options = {}) {
  startSignedInAs(as ? fakeSession(as.email) : null)
  if (as) fakeApi(as, api)

  const entries = [...history, address]
  const user = userEvent.setup()
  render(
    <MemoryRouter initialEntries={entries} initialIndex={entries.length - 1}>
      <AuthProvider>
        {/* One toast area, as in App.tsx. */}
        <Toaster>
          <AppRoutes />
        </Toaster>
        <BrowserProbe />
      </AuthProvider>
    </MemoryRouter>,
  )
  return { user }
}

function toCall(path: string, init: RequestInit = {}): ApiCall {
  return {
    method: init.method ?? 'GET',
    path,
    body: typeof init.body === 'string' ? (JSON.parse(init.body) as unknown) : undefined,
  }
}

/** Every request the page sent to the fake API, apart from /api/me, oldest first. */
export function sentCalls(): ApiCall[] {
  return vi
    .mocked(apiFetch)
    .mock.calls.filter(([path]) => path !== '/api/me')
    .map(([path, init]) => toCall(path, init))
}

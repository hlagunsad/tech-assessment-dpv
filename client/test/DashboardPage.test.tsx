import { screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError, apiFetch } from '@/lib/api'
import { resetFakeSupabase } from './helpers/fakeSupabase'
import { admin, renderApp, seedDashboard, sentCalls, viewer } from './helpers/renderApp'

vi.mock('@/lib/supabase', async () => (await import('./helpers/fakeSupabase')).supabaseModule)
vi.mock('@/lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api')>()),
  apiFetch: vi.fn(),
}))

beforeEach(() => {
  resetFakeSupabase()
  vi.mocked(apiFetch).mockReset()
})

/** Never settles: keeps a request pending for as long as the test needs. */
const pending = () => new Promise(() => {})

/** The value shown in the stat tile with this label. */
function tile(label: string) {
  const term = screen.getByText(label, { selector: 'dt' })
  return term.nextElementSibling?.textContent
}

async function findTiles() {
  await screen.findByText('Total trips', { selector: 'dt' })
}

function dashboardRequests() {
  return sentCalls().filter((call) => call.path === '/api/dashboard')
}

const CHART = 'Revenue and operating cost by route'

describe('Dashboard totals (TAH-37)', () => {
  it('shows the five totals, with money as US dollars', async () => {
    renderApp('/dashboard', { as: admin })
    await findTiles()

    expect(tile('Total trips')).toBe('15')
    expect(tile('Completed trips')).toBe('8')
    expect(tile('Total revenue')).toBe('$11,380.75')
    expect(tile('Operating expenses')).toBe('$7,402.75')
    expect(tile('Total profit')).toBe('$3,978.00')
  })

  it('says that money counts completed trips only', async () => {
    renderApp('/dashboard', { as: admin })

    expect(await screen.findByText('Money counts completed trips only.')).toBeInTheDocument()
  })

  it('shows $0.00, not blanks, when no trip is completed yet', async () => {
    const none = {
      totals: { totalTrips: 7, completedTrips: 0, revenue: '0.00', expenses: '0.00', profit: '0.00' },
      byRoute: seedDashboard.byRoute.map((route) => ({ ...route, revenue: '0.00', operatingCost: '0.00' })),
    }
    renderApp('/dashboard', { as: admin, api: { 'GET /api/dashboard': none } })
    await findTiles()

    expect(tile('Total trips')).toBe('7')
    expect(tile('Completed trips')).toBe('0')
    expect(tile('Total revenue')).toBe('$0.00')
    expect(tile('Operating expenses')).toBe('$0.00')
    expect(tile('Total profit')).toBe('$0.00')
  })

  it('gives the Viewer the same totals', async () => {
    renderApp('/dashboard', { as: viewer })
    await findTiles()

    expect(tile('Total revenue')).toBe('$11,380.75')
    expect(tile('Total profit')).toBe('$3,978.00')
  })

  it('asks for fresh numbers on every visit, so a trip completed meanwhile is counted', async () => {
    const { user } = renderApp('/dashboard', { as: admin })
    await findTiles()

    await user.click(screen.getByRole('link', { name: 'Trips' }))
    await screen.findByRole('heading', { level: 1, name: 'Trips' })
    await user.click(screen.getByRole('link', { name: 'Dashboard' }))
    await findTiles()

    expect(dashboardRequests()).toHaveLength(2)
  })
})

describe('Dashboard: loading, errors and no trips (TAH-40)', () => {
  it('shows placeholders, and no numbers, while loading', async () => {
    renderApp('/dashboard', { as: admin, api: { 'GET /api/dashboard': pending } })

    expect(await screen.findByText('Loading the dashboard…')).toBeInTheDocument()
    expect(screen.queryByText(/\$/)).not.toBeInTheDocument()
    expect(screen.queryByText('Total trips', { selector: 'dt' })).not.toBeInTheDocument()
  })

  it('shows the reason and Retry, never zeros, when the numbers cannot be loaded; Retry loads them', async () => {
    const getDashboard = vi
      .fn()
      .mockRejectedValueOnce(new ApiError(500, 'INTERNAL', 'Something went wrong on our side. Please try again.'))
      .mockResolvedValue(seedDashboard)
    const { user } = renderApp('/dashboard', { as: admin, api: { 'GET /api/dashboard': getDashboard } })

    expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong on our side. Please try again.')
    expect(screen.queryByText(/\$0\.00/)).not.toBeInTheDocument()
    expect(screen.queryByText('Total trips', { selector: 'dt' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Retry' }))

    await findTiles()
    expect(tile('Total revenue')).toBe('$11,380.75')
  })

  it('shows the placeholders again while Retry loads, so the click visibly does something', async () => {
    const getDashboard = vi
      .fn()
      .mockRejectedValueOnce(new ApiError(500, 'INTERNAL', 'Something went wrong on our side. Please try again.'))
      .mockImplementation(pending)
    const { user } = renderApp('/dashboard', { as: admin, api: { 'GET /api/dashboard': getDashboard } })
    await screen.findByRole('alert')

    await user.click(screen.getByRole('button', { name: 'Retry' }))

    expect(await screen.findByText('Loading the dashboard…')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('says the server could not be reached when the network is down', async () => {
    renderApp('/dashboard', {
      as: admin,
      api: {
        'GET /api/dashboard': () => {
          throw new TypeError('Failed to fetch')
        },
      },
    })

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not reach the server. Check your connection and try again.')
  })

  it('says there are no trips yet, with a link to Trips, instead of a page of zeros', async () => {
    const empty = {
      totals: { totalTrips: 0, completedTrips: 0, revenue: '0.00', expenses: '0.00', profit: '0.00' },
      byRoute: seedDashboard.byRoute.map((route) => ({ ...route, revenue: '0.00', operatingCost: '0.00' })),
    }
    renderApp('/dashboard', { as: admin, api: { 'GET /api/dashboard': empty } })

    expect(await screen.findByText('No trips yet.')).toBeInTheDocument()
    const main = screen.getByRole('main')
    expect(within(main).getByRole('link', { name: 'Go to Trips' })).toHaveAttribute('href', '/trips')
    expect(screen.queryByText('Total trips', { selector: 'dt' })).not.toBeInTheDocument()
    expect(screen.queryByRole('figure', { name: CHART })).not.toBeInTheDocument()
  })
})

describe('Revenue and cost by route (TAH-38, TAH-39)', () => {
  it('names the chart and both series in a legend', async () => {
    renderApp('/dashboard', { as: admin })

    const chart = await screen.findByRole('figure', { name: CHART })
    const legend = within(chart).getByRole('list', { name: 'Legend' })
    expect(within(legend).getAllByRole('listitem').map((item) => item.textContent)).toEqual(['Revenue', 'Operating cost'])
  })

  it('offers the exact numbers as a table, one row per route', async () => {
    const { user } = renderApp('/dashboard', { as: admin })
    const chart = await screen.findByRole('figure', { name: CHART })

    await user.click(within(chart).getByText('Show the numbers'))

    const table = within(chart).getByRole('table')
    const [header, ...body] = within(table).getAllByRole('row')
    expect(within(header!).getAllByRole('columnheader').map((cell) => cell.textContent)).toEqual(['Route', 'Revenue', 'Operating cost'])
    expect(body.map((row) => Array.from(row.children, (cell) => cell.textContent))).toEqual([
      ['Route A - Harbor Line', '$3,390.75', '$2,102.25'],
      ['Route B - University Express', '$3,000.00', '$1,890.00'],
      ['Route C - Airport Shuttle', '$4,990.00', '$3,410.50'],
    ])
  })

  it('still lists a route with no completed trips, at $0.00', async () => {
    const quiet = {
      ...seedDashboard,
      byRoute: [...seedDashboard.byRoute, { routeId: 'route-d', routeName: 'Route D - Night Loop', revenue: '0.00', operatingCost: '0.00' }],
    }
    const { user } = renderApp('/dashboard', { as: admin, api: { 'GET /api/dashboard': quiet } })
    const chart = await screen.findByRole('figure', { name: CHART })

    await user.click(within(chart).getByText('Show the numbers'))

    const row = (await within(chart).findByText('Route D - Night Loop')).closest('tr')!
    await waitFor(() => expect(within(row).getAllByText('$0.00')).toHaveLength(2))
  })
})

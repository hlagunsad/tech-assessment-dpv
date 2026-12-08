import { screen, waitFor, within } from '@testing-library/react'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError, apiFetch } from '@/lib/api'
import type { Trip } from '@/types/trip'
import { resetFakeSupabase } from './helpers/fakeSupabase'
import { admin, renderApp, sentCalls, viewer } from './helpers/renderApp'

vi.mock('@/lib/supabase', async () => (await import('./helpers/fakeSupabase')).supabaseModule)
vi.mock('@/lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api')>()),
  apiFetch: vi.fn(),
}))

// Fictional trips, in the order the API sends them (newest date first).
const harbour = '0b7a9c1e-2f3d-4e5f-8a9b-1c2d3e4f5a6b'
const airport = '1c8b0d2f-3a4e-4f6a-9b0c-2d3e4f5a6b7c'
const hillside = '2d9c1e3a-4b5f-4a7b-8c1d-3e4f5a6b7c8d'

const trips: Trip[] = [
  {
    id: 'a1f0c3d2-0000-4000-8000-000000000015',
    tripCode: 'TRP-0015',
    tripDate: '2026-12-19',
    routeId: harbour,
    routeName: 'Harbour Loop',
    driverName: 'Mara Quinn',
    passengers: 18,
    revenue: '1140.75',
    operatingCost: '702.25',
    status: 'Scheduled',
  },
  {
    id: 'a1f0c3d2-0000-4000-8000-000000000010',
    tripCode: 'TRP-0010',
    tripDate: '2026-12-02',
    routeId: airport,
    routeName: 'Airport Express',
    driverName: 'Tomas Ilves',
    passengers: 0,
    revenue: '0.00',
    operatingCost: '85.50',
    status: 'Completed',
  },
  {
    id: 'a1f0c3d2-0000-4000-8000-000000000003',
    tripCode: 'TRP-0003',
    tripDate: '2026-11-20',
    routeId: hillside,
    routeName: 'Hillside Shuttle',
    driverName: 'Ines Okafor',
    passengers: 42,
    revenue: '2310.00',
    operatingCost: '1288.40',
    status: 'Cancelled',
  },
]

const completed = trips.filter((trip) => trip.status === 'Completed')

/** Never settles: keeps a request pending for as long as the test needs. */
const pending = () => new Promise(() => {})

beforeEach(() => {
  resetFakeSupabase()
  vi.mocked(apiFetch).mockReset()
})

/** The loaded table (the placeholder table shown while loading is busy). */
async function findTable() {
  return screen.findByRole('table', { name: 'Trips', busy: false })
}

/** The text of each cell in a body row. */
function cellsOf(row: HTMLElement) {
  return within(row)
    .getAllByRole('cell')
    .map((cell) => cell.textContent)
}

async function expectAddress(address: string) {
  await waitFor(() => expect(screen.getByTestId('address')).toHaveTextContent(new RegExp(`^${address.replace('?', '\\?')}$`)))
}

describe('Trips list (TAH-25)', () => {
  it('shows the eight columns in order', async () => {
    renderApp('/trips', { as: viewer, api: { 'GET /api/trips': { trips } } })

    const table = await findTable()
    const headers = within(table)
      .getAllByRole('columnheader')
      .map((cell) => cell.textContent)
    expect(headers).toEqual(['Trip ID', 'Date', 'Route', 'Driver', 'Passengers', 'Revenue', 'Operating cost', 'Status'])
  })

  it('shows every trip in the order the API sends, with money as US dollars', async () => {
    renderApp('/trips', { as: viewer, api: { 'GET /api/trips': { trips } } })

    const table = await findTable()
    const rows = within(table).getAllByRole('row').slice(1)
    expect(rows.map(cellsOf)).toEqual([
      ['TRP-0015', '2026-12-19', 'Harbour Loop', 'Mara Quinn', '18', '$1,140.75', '$702.25', 'Scheduled'],
      ['TRP-0010', '2026-12-02', 'Airport Express', 'Tomas Ilves', '0', '$0.00', '$85.50', 'Completed'],
      ['TRP-0003', '2026-11-20', 'Hillside Shuttle', 'Ines Okafor', '42', '$2,310.00', '$1,288.40', 'Cancelled'],
    ])
  })

  it('shows how many trips there are', async () => {
    renderApp('/trips', { as: viewer, api: { 'GET /api/trips': { trips } } })

    expect(await screen.findByText('3 trips')).toBeInTheDocument()
  })

  it('shows the status as a coloured label', async () => {
    renderApp('/trips', { as: viewer, api: { 'GET /api/trips': { trips } } })

    const table = await findTable()
    expect(within(table).getByText('Cancelled')).toHaveAttribute('data-status', 'Cancelled')
  })

  it('says "No trips yet" when there are none', async () => {
    renderApp('/trips', { as: viewer, api: { 'GET /api/trips': { trips: [] } } })

    expect(await screen.findByText('No trips yet')).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('gives a Viewer the same rows, with no Add trip button and no status control', async () => {
    renderApp('/trips', { as: viewer, api: { 'GET /api/trips': { trips } } })

    const table = await findTable()
    expect(within(table).getAllByRole('row')).toHaveLength(4)
    expect(within(table).queryByRole('combobox')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Add trip' })).not.toBeInTheDocument()
  })
})

describe('Trips list: dates in any time zone (TAH-25)', () => {
  const originalTimeZone = process.env.TZ

  beforeAll(() => {
    // Hawaii is 10 hours behind UTC: reading "2026-12-02" as a JavaScript Date there gives December 1.
    process.env.TZ = 'Pacific/Honolulu'
  })

  afterAll(() => {
    process.env.TZ = originalTimeZone
  })

  it('shows the date exactly as stored', async () => {
    // Proves the time zone took effect; without it this test could not catch a shifted date.
    expect(new Date('2026-12-02').getDate()).toBe(1)

    renderApp('/trips', { as: viewer, api: { 'GET /api/trips': { trips } } })

    const table = await findTable()
    expect(within(table).getByText('2026-12-02')).toBeInTheDocument()
  })
})

describe('Trips list: loading and errors (TAH-31)', () => {
  it('shows placeholder rows while the trips load', async () => {
    renderApp('/trips', { as: viewer, api: { 'GET /api/trips': pending } })

    const table = await screen.findByRole('table', { name: 'Trips', busy: true })
    expect(within(table).getByText('Loading trips…')).toBeInTheDocument()
    expect(screen.queryByText(/\d+ trips?$/)).not.toBeInTheDocument()
  })

  it('shows the rows once they arrive', async () => {
    // One promise made up front: the page sends its request from an effect, which can run just after
    // the placeholder table appears, so the answer must not depend on the request having been sent yet.
    const load = deferred()
    renderApp('/trips', { as: viewer, api: { 'GET /api/trips': () => load.promise } })
    await screen.findByRole('table', { name: 'Trips', busy: true })

    load.resolve({ trips })

    const table = await screen.findByRole('table', { name: 'Trips', busy: false })
    expect(within(table).getAllByRole('row')).toHaveLength(4)
  })

  it('shows the reason and a Retry button when the trips cannot be loaded; Retry loads them', async () => {
    const getTrips = vi
      .fn()
      .mockRejectedValueOnce(new ApiError(500, 'INTERNAL', 'Something went wrong on our side. Please try again.'))
      .mockResolvedValue({ trips })
    const { user } = renderApp('/trips', { as: viewer, api: { 'GET /api/trips': getTrips } })

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Something went wrong on our side. Please try again.')
    expect(screen.queryByRole('table')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Retry' }))

    const table = await findTable()
    expect(within(table).getAllByRole('row')).toHaveLength(4)
    expect(getTrips).toHaveBeenCalledTimes(2)
  })

  it('says the server could not be reached when the network is down', async () => {
    renderApp('/trips', {
      as: viewer,
      api: {
        'GET /api/trips': () => {
          throw new TypeError('Failed to fetch')
        },
      },
    })

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not reach the server. Check your connection and try again.')
  })
})

describe('Status filter (TAH-26)', () => {
  it('asks the server for the status in the address and shows it in the filter', async () => {
    renderApp('/trips?status=Completed', { as: viewer, api: { 'GET /api/trips?status=Completed': { trips: completed } } })

    const table = await findTable()
    expect(within(table).getAllByRole('row')).toHaveLength(2)
    expect(screen.getByRole('combobox', { name: 'Status' })).toHaveTextContent('Completed')
    expect(sentCalls().map((call) => call.path)).toEqual(['/api/trips?status=Completed'])
  })

  it('puts the chosen status in the address and shows only those trips; All shows every trip again', async () => {
    const { user } = renderApp('/trips', {
      as: viewer,
      api: { 'GET /api/trips': { trips }, 'GET /api/trips?status=Completed': { trips: completed } },
    })
    await findTable()
    const filter = screen.getByRole('combobox', { name: 'Status' })
    expect(filter).toHaveTextContent('All statuses')

    await user.click(filter)
    await user.click(await screen.findByRole('option', { name: 'Completed' }))

    await expectAddress('/trips?status=Completed')
    await waitFor(async () => expect(within(await findTable()).getAllByRole('row')).toHaveLength(2))

    await user.click(filter)
    await user.click(await screen.findByRole('option', { name: 'All statuses' }))

    await expectAddress('/trips')
    await waitFor(async () => expect(within(await findTable()).getAllByRole('row')).toHaveLength(4))
  })

  it('never shows the old rows under a newly chosen status while its trips load', async () => {
    const { user } = renderApp('/trips', {
      as: viewer,
      api: { 'GET /api/trips': { trips }, 'GET /api/trips?status=Completed': pending },
    })
    await findTable()

    await user.click(screen.getByRole('combobox', { name: 'Status' }))
    await user.click(await screen.findByRole('option', { name: 'Completed' }))

    expect(await screen.findByRole('table', { name: 'Trips', busy: true })).toBeInTheDocument()
    expect(screen.queryByText('TRP-0015')).not.toBeInTheDocument()
  })

  it('treats a status it does not know as All, and never sends it', async () => {
    renderApp('/trips?status=Bogus', { as: viewer, api: { 'GET /api/trips': { trips } } })

    const table = await findTable()
    expect(within(table).getAllByRole('row')).toHaveLength(4)
    expect(screen.getByRole('combobox', { name: 'Status' })).toHaveTextContent('All statuses')
    expect(sentCalls().map((call) => call.path)).toEqual(['/api/trips'])
  })

  it('says when no trip has the chosen status, and Clear filter shows every trip', async () => {
    const { user } = renderApp('/trips?status=Cancelled', {
      as: viewer,
      api: { 'GET /api/trips?status=Cancelled': { trips: [] }, 'GET /api/trips': { trips } },
    })

    expect(await screen.findByText('No trips match this filter.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Clear filter' }))

    await expectAddress('/trips')
    const table = await findTable()
    expect(within(table).getAllByRole('row')).toHaveLength(4)
  })
})

describe('Trips page for an Admin', () => {
  it('shows the same rows as for a Viewer', async () => {
    renderApp('/trips', { as: admin, api: { 'GET /api/trips': { trips } } })

    const table = await findTable()
    expect(within(table).getAllByRole('row')).toHaveLength(4)
  })
})

// ---- Add trip (TAH-28, TAH-31) ----

const routes = [
  { id: airport, name: 'Airport Express' },
  { id: harbour, name: 'Harbour Loop' },
  { id: hillside, name: 'Hillside Shuttle' },
]

/** What the server sends back for the trip the tests add. */
const saved: Trip = {
  id: 'a1f0c3d2-0000-4000-8000-000000000017',
  tripCode: 'TRP-0017',
  tripDate: '2026-12-09',
  routeId: harbour,
  routeName: 'Harbour Loop',
  driverName: 'Leo Brandt',
  passengers: 12,
  revenue: '1140.75',
  operatingCost: '702.25',
  status: 'Scheduled',
}

type User = ReturnType<typeof renderApp>['user']

async function openAddTrip(user: User) {
  await user.click(await screen.findByRole('button', { name: 'Add trip' }))
  return screen.findByRole('dialog', { name: 'Add trip' })
}

/** Picks an option in one of the dialog's dropdowns. */
async function choose(user: User, dialog: HTMLElement, label: string, option: string) {
  await user.click(within(dialog).getByRole('combobox', { name: label }))
  await user.click(await screen.findByRole('option', { name: option }))
  await waitFor(() => expect(within(dialog).getByRole('combobox', { name: label })).toHaveTextContent(option))
}

async function fillValidTrip(user: User, dialog: HTMLElement) {
  await user.type(within(dialog).getByLabelText('Date'), '2026-12-09')
  await choose(user, dialog, 'Route', 'Harbour Loop')
  await user.type(within(dialog).getByLabelText('Driver name'), 'Leo Brandt')
  await user.type(within(dialog).getByLabelText('Passengers'), '12')
  await user.type(within(dialog).getByLabelText('Revenue (USD)'), '1140.75')
  await user.type(within(dialog).getByLabelText('Operating cost (USD)'), '702.25')
}

function posts() {
  return sentCalls().filter((call) => call.method === 'POST')
}

describe('Add trip (TAH-28)', () => {
  it('opens from the Add trip button with the routes from the API and Status set to Scheduled', async () => {
    const { user } = renderApp('/trips', { as: admin, api: { 'GET /api/trips': { trips }, 'GET /api/routes': { routes } } })

    const dialog = await openAddTrip(user)

    expect(within(dialog).getByRole('combobox', { name: 'Status' })).toHaveTextContent('Scheduled')
    await user.click(within(dialog).getByRole('combobox', { name: 'Route' }))
    const options = (await screen.findAllByRole('option')).map((option) => option.textContent)
    expect(options).toEqual(['Airport Express', 'Harbour Loop', 'Hillside Shuttle'])
  })

  it('invites an Admin to add the first trip when there are none', async () => {
    renderApp('/trips', { as: admin, api: { 'GET /api/trips': { trips: [] } } })

    expect(await screen.findByText('No trips yet')).toBeInTheDocument()
    expect(screen.getByText('Add the first one with Add trip.')).toBeInTheDocument()
  })

  it('shows what is missing next to each field and sends nothing', async () => {
    const { user } = renderApp('/trips', { as: admin, api: { 'GET /api/trips': { trips }, 'GET /api/routes': { routes } } })
    const dialog = await openAddTrip(user)

    await user.click(within(dialog).getByRole('button', { name: 'Save' }))

    expect(await within(dialog).findByLabelText('Date')).toHaveAccessibleDescription('Choose the trip date.')
    expect(within(dialog).getByRole('combobox', { name: 'Route' })).toHaveAccessibleDescription('Choose a route.')
    expect(within(dialog).getByLabelText('Driver name')).toHaveAccessibleDescription("Enter the driver's name (up to 100 characters).")
    expect(within(dialog).getByLabelText('Passengers')).toHaveAccessibleDescription('Enter a whole number from 0 to 100.')
    expect(within(dialog).getByLabelText('Revenue (USD)')).toHaveAccessibleDescription('Enter an amount of 0 or more, with at most 2 decimals.')
    expect(within(dialog).getByLabelText('Operating cost (USD)')).toHaveAttribute('aria-invalid', 'true')
    expect(posts()).toHaveLength(0)
  })

  it('refuses negative money and fractional passengers before sending', async () => {
    const { user } = renderApp('/trips', { as: admin, api: { 'GET /api/trips': { trips }, 'GET /api/routes': { routes } } })
    const dialog = await openAddTrip(user)
    await fillValidTrip(user, dialog)
    await user.clear(within(dialog).getByLabelText('Revenue (USD)'))
    await user.type(within(dialog).getByLabelText('Revenue (USD)'), '-5')
    await user.clear(within(dialog).getByLabelText('Passengers'))
    await user.type(within(dialog).getByLabelText('Passengers'), '2.5')

    await user.click(within(dialog).getByRole('button', { name: 'Save' }))

    expect(await within(dialog).findByLabelText('Revenue (USD)')).toHaveAccessibleDescription(
      'Enter an amount of 0 or more, with at most 2 decimals.',
    )
    expect(within(dialog).getByLabelText('Passengers')).toHaveAccessibleDescription('Enter a whole number from 0 to 100.')
    expect(posts()).toHaveLength(0)
  })

  it('saves a valid trip, closes, and shows the new row in date order without a reload', async () => {
    const { user } = renderApp('/trips', {
      as: admin,
      api: { 'GET /api/trips': { trips }, 'GET /api/routes': { routes }, 'POST /api/trips': { trip: saved } },
    })
    const dialog = await openAddTrip(user)
    await fillValidTrip(user, dialog)

    await user.click(within(dialog).getByRole('button', { name: 'Save' }))

    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Add trip' })).not.toBeInTheDocument())
    expect(posts()).toEqual([
      {
        method: 'POST',
        path: '/api/trips',
        body: {
          tripDate: '2026-12-09',
          routeId: harbour,
          driverName: 'Leo Brandt',
          passengers: 12,
          revenue: '1140.75',
          operatingCost: '702.25',
          status: 'Scheduled',
        },
      },
    ])
    const codes = within(await findTable())
      .getAllByRole('row')
      .slice(1)
      .map((row) => within(row).getAllByRole('cell')[0]!.textContent)
    expect(codes).toEqual(['TRP-0015', 'TRP-0017', 'TRP-0010', 'TRP-0003'])
    expect(screen.getByText('4 trips')).toBeInTheDocument()
    expect(await screen.findByText('TRP-0017 added')).toBeInTheDocument()
    expect(sentCalls().filter((call) => call.path.startsWith('/api/trips') && call.method === 'GET')).toHaveLength(1)
  })

  it('accepts 0 passengers, revenue and operating cost', async () => {
    const { user } = renderApp('/trips', {
      as: admin,
      api: { 'GET /api/trips': { trips }, 'GET /api/routes': { routes }, 'POST /api/trips': { trip: saved } },
    })
    const dialog = await openAddTrip(user)
    await user.type(within(dialog).getByLabelText('Date'), '2026-12-09')
    await choose(user, dialog, 'Route', 'Harbour Loop')
    await user.type(within(dialog).getByLabelText('Driver name'), 'Leo Brandt')
    await user.type(within(dialog).getByLabelText('Passengers'), '0')
    await user.type(within(dialog).getByLabelText('Revenue (USD)'), '0')
    await user.type(within(dialog).getByLabelText('Operating cost (USD)'), '0')

    await user.click(within(dialog).getByRole('button', { name: 'Save' }))

    await waitFor(() => expect(posts()).toHaveLength(1))
    expect(posts()[0]!.body).toMatchObject({ passengers: 0, revenue: '0', operatingCost: '0' })
  })

  it('sends the status chosen in the form', async () => {
    const { user } = renderApp('/trips', {
      as: admin,
      api: { 'GET /api/trips': { trips }, 'GET /api/routes': { routes }, 'POST /api/trips': { trip: { ...saved, status: 'Completed' } } },
    })
    const dialog = await openAddTrip(user)
    await fillValidTrip(user, dialog)
    await choose(user, dialog, 'Status', 'Completed')

    await user.click(within(dialog).getByRole('button', { name: 'Save' }))

    await waitFor(() => expect(posts()).toHaveLength(1))
    expect(posts()[0]!.body).toMatchObject({ status: 'Completed' })
  })

  it('says so when the new trip is hidden by the filter, and leaves the list as it was', async () => {
    const { user } = renderApp('/trips?status=Completed', {
      as: admin,
      api: { 'GET /api/trips?status=Completed': { trips: completed }, 'GET /api/routes': { routes }, 'POST /api/trips': { trip: saved } },
    })
    const dialog = await openAddTrip(user)
    await fillValidTrip(user, dialog)

    await user.click(within(dialog).getByRole('button', { name: 'Save' }))

    expect(await screen.findByText("It isn't shown because the list is filtered to Completed.")).toBeInTheDocument()
    expect(within(await findTable()).getAllByRole('row')).toHaveLength(2)
  })

  it("puts the server's field messages next to the fields, and anything else in the form message", async () => {
    const refusal = new ApiError(400, 'VALIDATION_ERROR', 'Some fields are not valid.', {
      routeId: 'No route with this id.',
      driverName: "Enter the driver's name (up to 100 characters).",
      tripCode: 'This field cannot be set.',
    })
    const { user } = renderApp('/trips', {
      as: admin,
      api: {
        'GET /api/trips': { trips },
        'GET /api/routes': { routes },
        'POST /api/trips': () => {
          throw refusal
        },
      },
    })
    const dialog = await openAddTrip(user)
    await fillValidTrip(user, dialog)

    await user.click(within(dialog).getByRole('button', { name: 'Save' }))

    expect(await within(dialog).findByText('This field cannot be set.')).toBeInTheDocument()
    expect(within(dialog).getByRole('combobox', { name: 'Route' })).toHaveAccessibleDescription('No route with this id.')
    expect(within(dialog).getByLabelText('Driver name')).toHaveAccessibleDescription("Enter the driver's name (up to 100 characters).")
    expect(screen.getByRole('dialog', { name: 'Add trip' })).toBeInTheDocument()
    // The first field the server named gets the focus, as the form's own checks do.
    expect(within(dialog).getByRole('combobox', { name: 'Route' })).toHaveFocus()
  })

  it('starts empty again after Cancel', async () => {
    const { user } = renderApp('/trips', { as: admin, api: { 'GET /api/trips': { trips }, 'GET /api/routes': { routes } } })
    let dialog = await openAddTrip(user)
    await user.type(within(dialog).getByLabelText('Driver name'), 'Leo Brandt')
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(within(dialog).getByLabelText('Date')).toHaveAttribute('aria-invalid', 'true'))

    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Add trip' })).not.toBeInTheDocument())
    dialog = await openAddTrip(user)

    expect(within(dialog).getByLabelText('Driver name')).toHaveValue('')
    expect(within(dialog).getByLabelText('Date')).not.toHaveAttribute('aria-invalid')
  })

  it('shows why the routes could not be loaded, and Retry loads them', async () => {
    const getRoutes = vi
      .fn()
      .mockRejectedValueOnce(new ApiError(500, 'INTERNAL', 'Something went wrong on our side. Please try again.'))
      .mockResolvedValue({ routes })
    const { user } = renderApp('/trips', { as: admin, api: { 'GET /api/trips': { trips }, 'GET /api/routes': getRoutes } })
    const dialog = await openAddTrip(user)

    expect(await within(dialog).findByText('Something went wrong on our side. Please try again.')).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Retry' }))

    await choose(user, dialog, 'Route', 'Hillside Shuttle')
  })
})

describe('Add trip: the route list after a failure (code review)', () => {
  it('asks again on reopening, without showing the old error and Retry while it waits', async () => {
    const getRoutes = vi
      .fn()
      .mockRejectedValueOnce(new ApiError(500, 'INTERNAL', 'Something went wrong on our side. Please try again.'))
      .mockImplementation(pending)
    const { user } = renderApp('/trips', { as: admin, api: { 'GET /api/trips': { trips }, 'GET /api/routes': getRoutes } })
    let dialog = await openAddTrip(user)
    await within(dialog).findByText('Something went wrong on our side. Please try again.')

    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Add trip' })).not.toBeInTheDocument())
    dialog = await openAddTrip(user)

    await waitFor(() => expect(getRoutes).toHaveBeenCalledTimes(2))
    expect(within(dialog).queryByText('Something went wrong on our side. Please try again.')).not.toBeInTheDocument()
    expect(within(dialog).queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument()
    expect(within(dialog).getByRole('combobox', { name: 'Route' })).toHaveTextContent('Loading routes…')
  })
})

describe('Add trip: saving and failures (TAH-31)', () => {
  it('shows Saving… while the trip is sent, and a second press or Enter sends nothing more', async () => {
    const { user } = renderApp('/trips', {
      as: admin,
      api: { 'GET /api/trips': { trips }, 'GET /api/routes': { routes }, 'POST /api/trips': pending },
    })
    const dialog = await openAddTrip(user)
    await fillValidTrip(user, dialog)

    await user.click(within(dialog).getByRole('button', { name: 'Save' }))

    const saving = await within(dialog).findByRole('button', { name: 'Saving…' })
    expect(saving).toBeDisabled()
    await user.click(saving)
    await user.type(within(dialog).getByLabelText('Driver name'), '{Enter}')
    expect(posts()).toHaveLength(1)
  })

  it('stays open while saving, so the result has somewhere to show', async () => {
    const { user } = renderApp('/trips', {
      as: admin,
      api: { 'GET /api/trips': { trips }, 'GET /api/routes': { routes }, 'POST /api/trips': pending },
    })
    const dialog = await openAddTrip(user)
    await fillValidTrip(user, dialog)
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))
    await within(dialog).findByRole('button', { name: 'Saving…' })

    await user.keyboard('{Escape}')

    expect(screen.getByRole('dialog', { name: 'Add trip' })).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toBeDisabled()
  })

  it.each([
    ['a Viewer-only account (403)', new ApiError(403, 'FORBIDDEN', 'You do not have permission to do this.'), 'You do not have permission to do this.'],
    [
      'an expired sign-in (401)',
      new ApiError(401, 'UNAUTHENTICATED', 'Your sign-in has expired. Please sign in again.'),
      'Your sign-in has expired. Please sign in again.',
    ],
    ['no network', new TypeError('Failed to fetch'), 'Could not reach the server. Check your connection and try again.'],
  ])('explains %s in the form and keeps what was typed', async (_case, failure, message) => {
    const { user } = renderApp('/trips', {
      as: admin,
      api: {
        'GET /api/trips': { trips },
        'GET /api/routes': { routes },
        'POST /api/trips': () => {
          throw failure
        },
      },
    })
    const dialog = await openAddTrip(user)
    await fillValidTrip(user, dialog)

    await user.click(within(dialog).getByRole('button', { name: 'Save' }))

    await waitFor(() => expect(within(dialog).getByRole('alert')).toHaveTextContent(message))
    expect(within(dialog).getByLabelText('Driver name')).toHaveValue('Leo Brandt')
    expect(within(dialog).getByRole('button', { name: 'Save' })).toBeEnabled()
  })
})

// ---- Status control (TAH-29) ----

/** A request the test answers when it chooses. */
function deferred() {
  let resolve: (value: unknown) => void = () => {}
  let reject: (reason: unknown) => void = () => {}
  const promise = new Promise((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

const [first, second] = trips as [Trip, Trip, Trip]

function statusControl(table: HTMLElement, code: string) {
  return within(table).getByRole('combobox', { name: `Status for ${code}` })
}

async function chooseStatus(user: User, table: HTMLElement, code: string, status: string) {
  await user.click(statusControl(table, code))
  await user.click(await screen.findByRole('option', { name: status }))
}

function patches() {
  return sentCalls().filter((call) => call.method === 'PATCH')
}

describe('Status control (TAH-29)', () => {
  it('gives an Admin a status control on each row, showing the current status', async () => {
    renderApp('/trips', { as: admin, api: { 'GET /api/trips': { trips } } })

    const table = await findTable()
    expect(statusControl(table, 'TRP-0015')).toHaveTextContent('Scheduled')
    expect(statusControl(table, 'TRP-0010')).toHaveTextContent('Completed')
    expect(statusControl(table, 'TRP-0003')).toHaveTextContent('Cancelled')
  })

  it('updates the row at once, shows it saving, sends the change, then confirms', async () => {
    const save = deferred()
    const { user } = renderApp('/trips', {
      as: admin,
      api: { 'GET /api/trips': { trips }, [`PATCH /api/trips/${first.id}/status`]: () => save.promise },
    })
    const table = await findTable()

    await chooseStatus(user, table, 'TRP-0015', 'Completed')

    const control = statusControl(table, 'TRP-0015')
    await waitFor(() => expect(control).toHaveTextContent('Completed'))
    // Read-only, not disabled: a disabled button drops the keyboard focus, so a keyboard user's next
    // Tab would start again from the top of the page (seen in Chrome).
    expect(control).toHaveAttribute('aria-readonly', 'true')
    expect(control).toBeEnabled()
    const row = control.closest('tr')!
    expect(within(row).getByText('Saving…')).toBeInTheDocument()
    expect(patches()).toEqual([{ method: 'PATCH', path: `/api/trips/${first.id}/status`, body: { status: 'Completed' } }])

    save.resolve({ trip: { ...first, status: 'Completed' } })

    expect(await screen.findByText('TRP-0015 is now Completed')).toBeInTheDocument()
    await waitFor(() => expect(control).not.toHaveAttribute('aria-readonly'))
    expect(control).toHaveTextContent('Completed')
    expect(within(row).queryByText('Saving…')).not.toBeInTheDocument()
  })

  it('puts the old status back and says why when the change cannot be saved', async () => {
    const { user } = renderApp('/trips', {
      as: admin,
      api: {
        'GET /api/trips': { trips },
        [`PATCH /api/trips/${first.id}/status`]: () => {
          throw new ApiError(500, 'INTERNAL', 'Something went wrong on our side. Please try again.')
        },
      },
    })
    const table = await findTable()

    await chooseStatus(user, table, 'TRP-0015', 'Cancelled')

    expect(await screen.findByText("Couldn't change TRP-0015")).toBeInTheDocument()
    expect(screen.getByText('Something went wrong on our side. Please try again.')).toBeInTheDocument()
    const control = statusControl(table, 'TRP-0015')
    await waitFor(() => expect(control).toHaveTextContent('Scheduled'))
    expect(control).not.toHaveAttribute('aria-readonly')
  })

  it('sends nothing more for a row while its change is being saved', async () => {
    const { user } = renderApp('/trips', {
      as: admin,
      api: { 'GET /api/trips': { trips }, [`PATCH /api/trips/${first.id}/status`]: pending },
    })
    const table = await findTable()
    await chooseStatus(user, table, 'TRP-0015', 'Completed')
    const control = statusControl(table, 'TRP-0015')
    await waitFor(() => expect(control).toHaveAttribute('aria-readonly', 'true'))

    await user.click(control)
    const option = await screen.findByRole('option', { name: 'Cancelled' })
    await user.click(option)

    expect(patches()).toHaveLength(1)
    expect(control).toHaveTextContent('Completed')
  })

  it("never undoes another row's saved change when a slower change fails", async () => {
    const slow = deferred()
    const { user } = renderApp('/trips', {
      as: admin,
      api: {
        'GET /api/trips': { trips },
        [`PATCH /api/trips/${second.id}/status`]: () => slow.promise,
        [`PATCH /api/trips/${first.id}/status`]: { trip: { ...first, status: 'Completed' } },
      },
    })
    const table = await findTable()

    // TRP-0010's change is sent first and is still waiting when TRP-0015's change is saved.
    await chooseStatus(user, table, 'TRP-0010', 'Cancelled')
    await chooseStatus(user, table, 'TRP-0015', 'Completed')
    expect(await screen.findByText('TRP-0015 is now Completed')).toBeInTheDocument()

    slow.reject(new ApiError(500, 'INTERNAL', 'Something went wrong on our side. Please try again.'))

    expect(await screen.findByText("Couldn't change TRP-0010")).toBeInTheDocument()
    await waitFor(() => expect(statusControl(table, 'TRP-0010')).toHaveTextContent('Completed'))
    expect(statusControl(table, 'TRP-0015')).toHaveTextContent('Completed')
  })
})

describe('Status control: choosing the same status', () => {
  it('sends nothing when the status chosen is the one the trip already has', async () => {
    const { user } = renderApp('/trips', { as: admin, api: { 'GET /api/trips': { trips } } })
    const table = await findTable()

    await chooseStatus(user, table, 'TRP-0015', 'Scheduled')

    await waitFor(() => expect(screen.queryByRole('option')).not.toBeInTheDocument())
    expect(patches()).toHaveLength(0)
  })
})

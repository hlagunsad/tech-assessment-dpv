import { beforeEach, describe, expect, it, vi } from 'vitest'
import { apiFetch } from '@/lib/api'
import { createTrip, listRoutes, listTrips, setTripStatus } from '@/services/trips'
import type { NewTrip, Trip } from '@/types/trip'

vi.mock('@/lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api')>()),
  apiFetch: vi.fn(),
}))

const fetchApi = vi.mocked(apiFetch)

const trip: Trip = {
  id: '6f1c2b9e-1d2a-4c3b-9e8f-0a1b2c3d4e5f',
  tripCode: 'TRP-0017',
  tripDate: '2026-12-09',
  routeId: '0b7a9c1e-2f3d-4e5f-8a9b-1c2d3e4f5a6b',
  routeName: 'Harbour Loop',
  driverName: 'Mara Quinn',
  passengers: 12,
  revenue: '1140.75',
  operatingCost: '702.25',
  status: 'Scheduled',
}

beforeEach(() => {
  fetchApi.mockReset()
})

describe('listTrips', () => {
  it('asks for every trip when no status is given', async () => {
    fetchApi.mockResolvedValue({ trips: [trip] })

    await expect(listTrips()).resolves.toEqual([trip])
    expect(fetchApi).toHaveBeenCalledWith('/api/trips')
  })

  it('asks the server to filter by the status given', async () => {
    fetchApi.mockResolvedValue({ trips: [] })

    await listTrips('Completed')

    expect(fetchApi).toHaveBeenCalledWith('/api/trips?status=Completed')
  })
})

describe('listRoutes', () => {
  it('asks for the routes', async () => {
    const routes = [{ id: trip.routeId, name: 'Harbour Loop' }]
    fetchApi.mockResolvedValue({ routes })

    await expect(listRoutes()).resolves.toEqual(routes)
    expect(fetchApi).toHaveBeenCalledWith('/api/routes')
  })
})

describe('createTrip', () => {
  it('sends the new trip as JSON and gives back the saved trip', async () => {
    const input: NewTrip = {
      tripDate: '2026-12-09',
      routeId: trip.routeId,
      driverName: 'Mara Quinn',
      passengers: 12,
      revenue: '1140.75',
      operatingCost: '702.25',
      status: 'Scheduled',
    }
    fetchApi.mockResolvedValue({ trip })

    await expect(createTrip(input)).resolves.toEqual(trip)

    const [path, init] = fetchApi.mock.calls[0]!
    expect(path).toBe('/api/trips')
    expect(init?.method).toBe('POST')
    expect(new Headers(init?.headers).get('content-type')).toBe('application/json')
    expect(JSON.parse(String(init?.body))).toEqual(input)
  })
})

describe('setTripStatus', () => {
  it('sends the new status for one trip and gives back the saved trip', async () => {
    fetchApi.mockResolvedValue({ trip: { ...trip, status: 'Completed' } })

    await expect(setTripStatus(trip.id, 'Completed')).resolves.toMatchObject({ status: 'Completed' })

    const [path, init] = fetchApi.mock.calls[0]!
    expect(path).toBe(`/api/trips/${trip.id}/status`)
    expect(init?.method).toBe('PATCH')
    expect(new Headers(init?.headers).get('content-type')).toBe('application/json')
    expect(JSON.parse(String(init?.body))).toEqual({ status: 'Completed' })
  })

  it('keeps an odd id inside its own part of the address', async () => {
    fetchApi.mockResolvedValue({ trip })

    await setTripStatus('a/../b?c', 'Completed')

    expect(fetchApi.mock.calls[0]![0]).toBe('/api/trips/a%2F..%2Fb%3Fc/status')
  })
})

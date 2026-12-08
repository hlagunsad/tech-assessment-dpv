import { apiFetch } from '@/lib/api'
import type { NewTrip, Route, Trip, TripStatus } from '@/types/trip'

// The Trips API (docs/architecture.md §5). Each call goes through apiFetch, which adds the sign-in
// token and turns a refusal into an ApiError. The server decides who may write; these only ask.

const sendJson = (method: 'POST' | 'PATCH', body: unknown): RequestInit => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
})

/** Every trip, or only those with one status; newest date first (the server sorts). */
export async function listTrips(status?: TripStatus): Promise<Trip[]> {
  const path = status ? `/api/trips?status=${encodeURIComponent(status)}` : '/api/trips'
  const { trips } = await apiFetch<{ trips: Trip[] }>(path)
  return trips
}

/** The routes a trip can run on, sorted by name. */
export async function listRoutes(): Promise<Route[]> {
  const { routes } = await apiFetch<{ routes: Route[] }>('/api/routes')
  return routes
}

/** Saves a new trip (Admin only). Returns it as saved, with its TRP code and route name. */
export async function createTrip(input: NewTrip): Promise<Trip> {
  const { trip } = await apiFetch<{ trip: Trip }>('/api/trips', sendJson('POST', input))
  return trip
}

/** Sets one trip's status (Admin only). Returns the trip as saved. */
export async function setTripStatus(id: string, status: TripStatus): Promise<Trip> {
  const { trip } = await apiFetch<{ trip: Trip }>(`/api/trips/${encodeURIComponent(id)}/status`, sendJson('PATCH', { status }))
  return trip
}

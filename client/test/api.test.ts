import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError, apiFetch, messageFor } from '@/lib/api'
import { supabase } from '@/lib/supabase'

vi.mock('@/lib/supabase', () => ({
  supabase: { auth: { getSession: vi.fn() } },
}))

const getSession = vi.mocked(supabase.auth.getSession)
const fetchMock = vi.fn<typeof fetch>()

function signedInWith(accessToken: string | null) {
  getSession.mockResolvedValue({
    data: { session: accessToken ? { access_token: accessToken } : null },
    error: null,
  } as never)
}

function respond(status: number, body: string, contentType = 'application/json') {
  fetchMock.mockResolvedValue(new Response(body, { status, headers: { 'content-type': contentType } }))
}

function sentHeaders(): Headers {
  return new Headers(fetchMock.mock.calls[0]![1]!.headers)
}

describe('apiFetch', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock)
    fetchMock.mockReset()
    getSession.mockReset()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('sends the signed-in access token and returns the JSON answer', async () => {
    signedInWith('token-123')
    respond(200, JSON.stringify({ email: 'admin@example.test', role: 'admin' }))

    const body = await apiFetch<{ email: string; role: string }>('/api/me')

    expect(fetchMock.mock.calls[0]![0]).toBe('/api/me')
    expect(sentHeaders().get('authorization')).toBe('Bearer token-123')
    expect(body).toEqual({ email: 'admin@example.test', role: 'admin' })
  })

  it('sends no Authorization header when nobody is signed in', async () => {
    signedInWith(null)
    respond(401, JSON.stringify({ error: { code: 'UNAUTHENTICATED', message: 'You are not signed in.' } }))

    await expect(apiFetch('/api/me')).rejects.toBeInstanceOf(ApiError)
    expect(sentHeaders().has('authorization')).toBe(false)
  })

  it('turns the API error shape into an ApiError with the status, code and message', async () => {
    signedInWith('token-123')
    respond(403, JSON.stringify({ error: { code: 'FORBIDDEN', message: 'You do not have permission to do this.' } }))

    const error = await apiFetch('/api/trips').catch((e: unknown) => e)

    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 403, code: 'FORBIDDEN', message: 'You do not have permission to do this.' })
  })

  it('keeps the fields a validation error names, with their messages', async () => {
    signedInWith('token-123')
    respond(
      400,
      JSON.stringify({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Some fields are not valid.',
          fields: {
            revenue: 'Enter an amount of 0 or more, with at most 2 decimals.',
            driverName: "Enter the driver's name (up to 100 characters).",
          },
        },
      }),
    )

    const error = await apiFetch('/api/trips', { method: 'POST' }).catch((e: unknown) => e)

    expect(error).toBeInstanceOf(ApiError)
    expect((error as ApiError).fields).toEqual({
      revenue: 'Enter an amount of 0 or more, with at most 2 decimals.',
      driverName: "Enter the driver's name (up to 100 characters).",
    })
  })

  it('has no fields when the error names none', async () => {
    signedInWith('token-123')
    respond(403, JSON.stringify({ error: { code: 'FORBIDDEN', message: 'You do not have permission to do this.' } }))

    const error = (await apiFetch('/api/trips').catch((e: unknown) => e)) as ApiError

    expect(error.fields).toBeUndefined()
  })

  it('drops a field message that is not text', async () => {
    signedInWith('token-123')
    respond(
      400,
      JSON.stringify({
        error: { code: 'VALIDATION_ERROR', message: 'Some fields are not valid.', fields: { status: 'Choose Scheduled, Completed or Cancelled.', odd: 42 } },
      }),
    )

    const error = (await apiFetch('/api/trips').catch((e: unknown) => e)) as ApiError

    expect(error.fields).toEqual({ status: 'Choose Scheduled, Completed or Cancelled.' })
  })

  it('still gives a plain ApiError when the failure is not in the API shape (a proxy page, say)', async () => {
    signedInWith('token-123')
    respond(502, '<html>Bad gateway</html>', 'text/html')

    const error = await apiFetch('/api/me').catch((e: unknown) => e)

    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 502, code: 'HTTP_ERROR', message: 'Something went wrong. Please try again.' })
  })
})

describe('messageFor', () => {
  it("gives an ApiError's own message", () => {
    expect(messageFor(new ApiError(401, 'UNAUTHENTICATED', 'Your sign-in has expired. Please sign in again.'))).toBe(
      'Your sign-in has expired. Please sign in again.',
    )
  })

  it('says the server could not be reached for anything else (fetch fails with a TypeError when offline)', () => {
    expect(messageFor(new TypeError('Failed to fetch'))).toBe('Could not reach the server. Check your connection and try again.')
  })
})

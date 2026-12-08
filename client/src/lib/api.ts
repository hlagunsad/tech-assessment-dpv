import { supabase } from '@/lib/supabase'

/** A refused or failed API request, carrying the API's own code and message (see docs/architecture.md §5). */
export class ApiError extends Error {
  readonly status: number
  readonly code: string

  constructor(status: number, code: string, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

/**
 * Calls the API with the signed-in person's access token. Every API call in the app goes through here.
 * Returns the parsed JSON on success; throws ApiError otherwise.
 */
export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const { data } = await supabase.auth.getSession()
  const headers = new Headers(init.headers)
  const accessToken = data.session?.access_token
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`)

  const response = await fetch(path, { ...init, headers })
  if (response.ok) return (await response.json()) as T
  throw await toApiError(response)
}

async function toApiError(response: Response): Promise<ApiError> {
  try {
    const body: unknown = await response.json()
    const error = (body as { error?: { code?: unknown; message?: unknown } } | null)?.error
    if (typeof error?.code === 'string' && typeof error.message === 'string') {
      return new ApiError(response.status, error.code, error.message)
    }
  } catch {
    // Not JSON (a proxy or platform error page): fall through to the plain message.
  }
  return new ApiError(response.status, 'HTTP_ERROR', 'Something went wrong. Please try again.')
}

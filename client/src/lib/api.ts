import { supabase } from '@/lib/supabase'

/** Input problems the API found: field name → what is wrong with it, in plain words. */
export type FieldErrors = Record<string, string>

/**
 * A refused or failed API request, carrying the API's own code and message (see docs/architecture.md §5).
 * A validation error (400) also names the fields at fault.
 */
export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly fields?: FieldErrors

  constructor(status: number, code: string, message: string, fields?: FieldErrors) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.fields = fields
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
    const error = (body as { error?: { code?: unknown; message?: unknown; fields?: unknown } } | null)?.error
    if (typeof error?.code === 'string' && typeof error.message === 'string') {
      return new ApiError(response.status, error.code, error.message, toFieldErrors(error.fields))
    }
  } catch {
    // Not JSON (a proxy or platform error page): fall through to the plain message.
  }
  return new ApiError(response.status, 'HTTP_ERROR', 'Something went wrong. Please try again.')
}

/** Keeps only field messages that are text, so the page can show them as they are. */
function toFieldErrors(value: unknown): FieldErrors | undefined {
  if (typeof value !== 'object' || value === null) return undefined
  const fields: FieldErrors = {}
  for (const [field, message] of Object.entries(value)) {
    if (typeof message === 'string') fields[field] = message
  }
  return fields
}

/**
 * What to tell the person when a request failed. The API's messages are written for people and carry
 * nothing internal, so they are shown as they are. fetch() itself fails with a TypeError when the
 * network is down; that, and anything else unexpected, gets the same plain message.
 */
export function messageFor(error: unknown): string {
  if (error instanceof ApiError) return error.message
  return 'Could not reach the server. Check your connection and try again.'
}

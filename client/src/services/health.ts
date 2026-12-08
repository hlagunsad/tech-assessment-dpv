export type ApiHealth = 'ok' | 'down'

/** Asks the API whether it is up. Any network error or non-2xx answer counts as down. */
export async function fetchApiHealth(): Promise<ApiHealth> {
  try {
    const res = await fetch('/api/health')
    return res.ok ? 'ok' : 'down'
  } catch {
    return 'down'
  }
}

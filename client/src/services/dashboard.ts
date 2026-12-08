import { apiFetch } from '@/lib/api'
import type { Dashboard } from '@/types/dashboard'

/** The dashboard numbers (any signed-in role). The server does every sum; the page only shows them. */
export function getDashboard(): Promise<Dashboard> {
  return apiFetch<Dashboard>('/api/dashboard')
}

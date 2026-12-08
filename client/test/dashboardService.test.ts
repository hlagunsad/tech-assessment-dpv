import { beforeEach, describe, expect, it, vi } from 'vitest'
import { apiFetch } from '@/lib/api'
import { getDashboard } from '@/services/dashboard'

vi.mock('@/lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api')>()),
  apiFetch: vi.fn(),
}))

beforeEach(() => {
  vi.mocked(apiFetch).mockReset()
})

describe('getDashboard', () => {
  it('asks the API for the dashboard and gives back its answer', async () => {
    const answer = {
      totals: { totalTrips: 15, completedTrips: 8, revenue: '11380.75', expenses: '7402.75', profit: '3978.00' },
      byRoute: [],
    }
    vi.mocked(apiFetch).mockResolvedValue(answer)

    await expect(getDashboard()).resolves.toEqual(answer)
    expect(apiFetch).toHaveBeenCalledWith('/api/dashboard')
  })
})

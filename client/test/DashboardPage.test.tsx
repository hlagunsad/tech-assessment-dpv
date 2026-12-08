import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AppRoutes } from '@/AppRoutes'
import { ApiError, apiFetch } from '@/lib/api'

vi.mock('@/lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api')>()),
  apiFetch: vi.fn(),
}))
vi.mock('@/lib/supabase', () => ({ supabase: { auth: {} } }))

const apiFetchMock = vi.mocked(apiFetch)

function renderDashboard() {
  render(
    <MemoryRouter initialEntries={['/dashboard']}>
      <AppRoutes />
    </MemoryRouter>,
  )
}

describe('Dashboard placeholder at /dashboard', () => {
  beforeEach(() => {
    apiFetchMock.mockReset()
  })

  it('asks the API who is signed in and shows the email and role it answers', async () => {
    apiFetchMock.mockResolvedValue({ email: 'admin@example.test', role: 'admin' })

    renderDashboard()

    expect(await screen.findByText('Signed in as admin@example.test (admin)')).toBeInTheDocument()
    expect(apiFetchMock).toHaveBeenCalledWith('/api/me')
    expect(screen.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeInTheDocument()
  })

  it("shows the API's own message when the request is refused", async () => {
    apiFetchMock.mockRejectedValue(new ApiError(401, 'UNAUTHENTICATED', 'You are not signed in.'))

    renderDashboard()

    expect(await screen.findByText('You are not signed in.')).toBeInTheDocument()
  })
})

import { screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { apiFetch } from '@/lib/api'
import { resetFakeSupabase } from './helpers/fakeSupabase'
import { admin, renderApp } from './helpers/renderApp'

vi.mock('@/lib/supabase', async () => (await import('./helpers/fakeSupabase')).supabaseModule)
vi.mock('@/lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api')>()),
  apiFetch: vi.fn(),
}))

beforeEach(() => {
  resetFakeSupabase()
  vi.mocked(apiFetch).mockReset()
})

describe('Dashboard placeholder', () => {
  it('shows the Dashboard heading inside the signed-in shell', async () => {
    renderApp('/dashboard', { as: admin })

    expect(await screen.findByRole('heading', { level: 1, name: 'Dashboard' })).toBeInTheDocument()
    expect(screen.getByRole('banner')).toBeInTheDocument()
  })

  it('makes no API call of its own: the shell already asked who is signed in', async () => {
    renderApp('/dashboard', { as: admin })
    await screen.findByRole('heading', { level: 1, name: 'Dashboard' })

    expect(vi.mocked(apiFetch)).toHaveBeenCalledTimes(1)
    expect(vi.mocked(apiFetch)).toHaveBeenCalledWith('/api/me')
  })
})

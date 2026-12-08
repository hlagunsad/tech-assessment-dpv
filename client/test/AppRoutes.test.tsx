import { screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError, apiFetch } from '@/lib/api'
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

async function expectAddress(address: string) {
  await waitFor(() => expect(screen.getByTestId('address')).toHaveTextContent(new RegExp(`^${address}$`)))
}

describe('routes when signed out', () => {
  it.each(['/dashboard', '/trips'])('%s leads to Sign In', async (address) => {
    renderApp(address)

    await expectAddress('/login')
    expect(screen.getByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
  })

  it('an unknown address leads to the Dashboard, which then leads to Sign In', async () => {
    renderApp('/no-such-page')

    await expectAddress('/login')
  })
})

describe('routes when signed in', () => {
  it('Sign In sends a signed-in person on to the Dashboard', async () => {
    renderApp('/login', { as: admin })

    await expectAddress('/dashboard')
    expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeInTheDocument()
  })

  it.each(['/', '/no-such-page'])('%s leads to the Dashboard', async (address) => {
    renderApp(address, { as: admin })

    await expectAddress('/dashboard')
    expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeInTheDocument()
  })

  it('/trips shows the Trips page', async () => {
    renderApp('/trips', { as: admin })

    expect(await screen.findByRole('heading', { level: 1, name: 'Trips' })).toBeInTheDocument()
  })

  it('shows no page content while the session is still being checked', async () => {
    renderApp('/dashboard', { as: admin })
    // Replaces the answer renderApp set: /api/me now never answers. The session arrives a moment later,
    // so the app's request picks up this one.
    vi.mocked(apiFetch).mockReturnValue(new Promise(() => {}))

    await Promise.resolve()
    expect(screen.queryByRole('heading', { name: 'Dashboard' })).not.toBeInTheDocument()
    expect(screen.queryByRole('banner')).not.toBeInTheDocument()
  })
})

describe('the component preview', () => {
  it('is at /kit while developing, without signing in', async () => {
    renderApp('/kit')

    expect(await screen.findByRole('heading', { name: 'Component preview' })).toBeInTheDocument()
  })
})

describe('when the account cannot be checked', () => {
  it('says so with Retry instead of showing a page with the wrong role; Retry brings the Admin screens back', async () => {
    // If /api/me fails (not 401), the app doesn't know the role. Showing the page anyway would give an
    // Admin the Viewer's screens with no explanation.
    const getMe = vi.fn().mockRejectedValueOnce(new ApiError(500, 'INTERNAL', 'Something went wrong on our side. Please try again.')).mockResolvedValue(admin)
    const { user } = renderApp('/trips', { as: admin, api: { 'GET /api/me': getMe } })

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent("We couldn't check your account.")
    expect(alert).toHaveTextContent('Something went wrong on our side. Please try again.')
    expect(screen.queryByRole('heading', { level: 1, name: 'Trips' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Retry' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Trips' })).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: 'Add trip' })).toBeInTheDocument()
  })
})

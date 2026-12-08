import { screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { apiFetch } from '@/lib/api'
import { auth, resetFakeSupabase } from './helpers/fakeSupabase'
import { admin, renderApp, viewer } from './helpers/renderApp'

vi.mock('@/lib/supabase', async () => (await import('./helpers/fakeSupabase')).supabaseModule)
vi.mock('@/lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api')>()),
  apiFetch: vi.fn(),
}))

beforeEach(() => {
  resetFakeSupabase()
  vi.mocked(apiFetch).mockReset()
})

async function topBar() {
  return within(await screen.findByRole('banner'))
}

describe('top bar', () => {
  it('shows the signed-in email and an Admin badge', async () => {
    renderApp('/dashboard', { as: admin })

    const bar = await topBar()
    expect(bar.getByText('admin@example.test')).toBeInTheDocument()
    expect(bar.getByText('Admin')).toBeInTheDocument()
  })

  it('shows a Viewer badge for the Viewer', async () => {
    renderApp('/dashboard', { as: viewer })

    const bar = await topBar()
    expect(bar.getByText('viewer@example.test')).toBeInTheDocument()
    expect(bar.getByText('Viewer')).toBeInTheDocument()
  })

  it('links to Dashboard and Trips and marks the current page', async () => {
    const { user } = renderApp('/dashboard', { as: admin })
    const bar = await topBar()

    expect(bar.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('aria-current', 'page')
    expect(bar.getByRole('link', { name: 'Trips' })).not.toHaveAttribute('aria-current')

    await user.click(bar.getByRole('link', { name: 'Trips' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Trips' })).toBeInTheDocument()
    expect(bar.getByRole('link', { name: 'Trips' })).toHaveAttribute('aria-current', 'page')
  })

  it('Sign out ends this browser session and returns to Sign In', async () => {
    const { user } = renderApp('/dashboard', { as: admin })
    const bar = await topBar()

    await user.click(bar.getByRole('button', { name: 'Sign out' }))

    await waitFor(() => expect(screen.getByTestId('address')).toHaveTextContent(/^\/login$/))
    expect(auth.signOut).toHaveBeenCalledWith({ scope: 'local' })
    expect(screen.getByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
    expect(screen.queryByRole('status')).not.toBeInTheDocument() // signing out on purpose is not "expired"
  })

  it('after Sign out, the Back button does not bring the signed-in pages back', async () => {
    const { user } = renderApp('/trips', { as: admin, history: ['/dashboard'] })
    const bar = await topBar()

    await user.click(bar.getByRole('button', { name: 'Sign out' }))
    await waitFor(() => expect(screen.getByTestId('address')).toHaveTextContent(/^\/login$/))

    await user.click(screen.getByTestId('browser-back'))

    await waitFor(() => expect(screen.getByTestId('address')).toHaveTextContent(/^\/login$/))
    expect(screen.queryByRole('heading', { name: 'Dashboard' })).not.toBeInTheDocument()
    expect(screen.queryByRole('banner')).not.toBeInTheDocument()
  })
})

import { act, screen, waitFor } from '@testing-library/react'
import type userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { apiFetch } from '@/lib/api'
import { signIn } from '@/services/auth'
import { emit, fakeSession, resetFakeSupabase } from './helpers/fakeSupabase'
import { admin, fakeApi, renderApp } from './helpers/renderApp'

// The page never talks to Supabase or the API in these tests: the client is the fake from
// helpers/fakeSupabase, and the sign-in service and API helper are stubs whose answers each test sets.
vi.mock('@/lib/supabase', async () => (await import('./helpers/fakeSupabase')).supabaseModule)
vi.mock('@/services/auth', () => ({ signIn: vi.fn() }))
vi.mock('@/lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api')>()),
  apiFetch: vi.fn(),
}))

const signInMock = vi.mocked(signIn)

async function renderAt(address: string) {
  const rendered = renderApp(address)
  await screen.findByRole('heading', { name: 'Sign in' })
  return rendered
}

async function fillAndSubmit(user: ReturnType<typeof userEvent.setup>, email: string, password: string) {
  if (email) await user.type(screen.getByLabelText('Email'), email)
  if (password) await user.type(screen.getByLabelText('Password'), password)
  await user.click(screen.getByRole('button', { name: 'Sign in' }))
}

/** Like the real client: a successful sign-in sends SIGNED_IN before signIn() returns. */
function signInSucceedsAs(me: { email: string; role: 'admin' | 'viewer' }) {
  // The API answers by address, as the real one does: /api/me with `me`, and the page the person
  // lands on (the Dashboard) with its own data.
  fakeApi(me)
  signInMock.mockImplementation(async () => {
    emit('SIGNED_IN', fakeSession(me.email))
    return { ok: true }
  })
}

beforeEach(() => {
  resetFakeSupabase()
  signInMock.mockReset()
  signInMock.mockResolvedValue({ ok: false, reason: 'invalid' })
  vi.mocked(apiFetch).mockReset()
})


describe('Sign In page: what is on screen', () => {
  it('shows the app name, a Sign in heading, the two fields and the button', async () => {
    await renderAt('/login')

    expect(screen.getByText('Transport Ops')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Sign in' })).toBeInTheDocument()

    const email = screen.getByLabelText('Email')
    expect(email).toHaveAttribute('type', 'email')
    expect(email).toHaveAttribute('autocomplete', 'username')

    const password = screen.getByLabelText('Password')
    expect(password).toHaveAttribute('type', 'password')
    expect(password).toHaveAttribute('autocomplete', 'current-password')

    expect(screen.getByRole('button', { name: 'Sign in' })).toHaveAttribute('type', 'submit')
  })

  it('starts with an empty message area and no expiry notice', async () => {
    await renderAt('/login')

    expect(screen.getByRole('alert')).toBeEmptyDOMElement()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('has no links (no sign-up or reset) and no signed-in top bar', async () => {
    await renderAt('/login')

    expect(screen.queryAllByRole('link')).toHaveLength(0)
    expect(screen.queryByText(/sign up|forgot|reset/i)).not.toBeInTheDocument()
    expect(screen.queryByRole('banner')).not.toBeInTheDocument()
  })
})

describe('Sign In page: empty fields are caught before anything is sent', () => {
  it('an empty email shows an error under the field and nothing is sent', async () => {
    const { user } = await renderAt('/login')

    await fillAndSubmit(user, '', 'some-password')

    const email = screen.getByLabelText('Email')
    expect(email).toHaveAttribute('aria-invalid', 'true')
    expect(email).toHaveAccessibleDescription('Enter your email.')
    expect(signInMock).not.toHaveBeenCalled()
  })

  it('an email of only spaces counts as empty', async () => {
    const { user } = await renderAt('/login')

    await fillAndSubmit(user, '   ', 'some-password')

    expect(screen.getByLabelText('Email')).toHaveAccessibleDescription('Enter your email.')
    expect(signInMock).not.toHaveBeenCalled()
  })

  it('an empty password shows an error under the field and nothing is sent', async () => {
    const { user } = await renderAt('/login')

    await fillAndSubmit(user, 'admin@example.test', '')

    const password = screen.getByLabelText('Password')
    expect(password).toHaveAttribute('aria-invalid', 'true')
    expect(password).toHaveAccessibleDescription('Enter your password.')
    expect(signInMock).not.toHaveBeenCalled()
  })

  it('the field errors clear once the form is sent with both filled in', async () => {
    const { user } = await renderAt('/login')

    await fillAndSubmit(user, '', '')
    expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true')

    await fillAndSubmit(user, 'admin@example.test', 'some-password')

    expect(screen.getByLabelText('Email')).not.toHaveAttribute('aria-invalid')
    expect(screen.getByLabelText('Password')).not.toHaveAttribute('aria-invalid')
  })
})

describe('Sign In page: sending the details', () => {
  it('passes what was typed to the sign-in service', async () => {
    const { user } = await renderAt('/login')

    await fillAndSubmit(user, 'admin@example.test', 'some-password')

    expect(signInMock).toHaveBeenCalledWith('admin@example.test', 'some-password')
  })

  it('wrong details show exactly "Email or password is incorrect", whichever one was wrong', async () => {
    const { user } = await renderAt('/login')

    await fillAndSubmit(user, 'unknown@example.test', 'some-password')
    expect(await screen.findByRole('alert')).toHaveTextContent(/^Email or password is incorrect$/)

    await user.clear(screen.getByLabelText('Email'))
    await user.clear(screen.getByLabelText('Password'))
    await fillAndSubmit(user, 'admin@example.test', 'wrong-password')
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(/^Email or password is incorrect$/))
    expect(screen.getByTestId('address')).toHaveTextContent(/^\/login$/)
  })

  it('any other failure shows a plain try-again message', async () => {
    signInMock.mockResolvedValue({ ok: false, reason: 'unexpected' })
    const { user } = await renderAt('/login')

    await fillAndSubmit(user, 'admin@example.test', 'some-password')

    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(/^Sign-in failed, please try again\.$/),
    )
  })

  it('a successful sign-in goes to the Dashboard', async () => {
    signInSucceedsAs(admin)
    const { user } = await renderAt('/login')

    await fillAndSubmit(user, 'admin@example.test', 'right-password')

    expect(await screen.findByRole('heading', { level: 1, name: 'Dashboard' })).toBeInTheDocument()
    expect(screen.getByTestId('address')).toHaveTextContent(/^\/dashboard$/)
  })

  // jsdom never really submits a form, so the address alone can't show a leak. What protects the
  // password is that the page cancels the browser's own submit and that the form is never GET.
  it('cancels the browser submit and uses POST, so a password never lands in the URL', async () => {
    const { user } = await renderAt('/login')
    let browserSubmitCancelled: boolean | undefined
    // Runs after React's handler, so it sees whether the page cancelled the submit.
    const watchSubmit = (event: Event) => {
      browserSubmitCancelled = event.defaultPrevented
    }
    window.addEventListener('submit', watchSubmit)

    try {
      await fillAndSubmit(user, 'someone@example.test', 'not-a-real-password')
    } finally {
      window.removeEventListener('submit', watchSubmit)
    }

    expect(browserSubmitCancelled).toBe(true)
    expect(screen.getByRole('button', { name: /Sign in|Signing in/ }).closest('form')).toHaveAttribute('method', 'post')
    expect(screen.getByTestId('address')).toHaveTextContent(/^\/login$/)
  })
})

describe('Sign In page: loading and error states (TAH-19)', () => {
  it('while signing in, the button is busy and a second press sends nothing more', async () => {
    let finish: (value: { ok: false; reason: 'invalid' }) => void = () => {}
    signInMock.mockImplementation(() => new Promise((resolve) => (finish = resolve)))
    const { user } = await renderAt('/login')

    await fillAndSubmit(user, 'admin@example.test', 'some-password')

    const button = screen.getByRole('button', { name: 'Signing in…' })
    expect(button).toBeDisabled()
    expect(button).toHaveAttribute('aria-busy', 'true')

    // Pressing Enter in a field, or clicking again, must send nothing more while the first is out.
    await user.type(screen.getByLabelText('Password'), '{Enter}')
    await user.click(button)
    expect(signInMock).toHaveBeenCalledTimes(1)

    await act(async () => finish({ ok: false, reason: 'invalid' }))
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeEnabled()
  })

  it('when the sign-in service cannot be reached, says so', async () => {
    signInMock.mockResolvedValue({ ok: false, reason: 'network' })
    const { user } = await renderAt('/login')

    await fillAndSubmit(user, 'admin@example.test', 'some-password')

    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(/^Could not reach the server, try again$/),
    )
  })

  it('when the sign-in expires mid-session, Sign In says why the person is back', async () => {
    renderApp('/dashboard', { as: admin })
    await screen.findByRole('heading', { level: 1, name: 'Dashboard' })

    act(() => emit('SIGNED_OUT', null)) // the session ended without Sign out being pressed

    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Your sign-in has expired. Please sign in again.')
  })
})

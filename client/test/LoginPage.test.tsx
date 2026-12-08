import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AppRoutes } from '@/AppRoutes'
import { apiFetch } from '@/lib/api'
import { signIn } from '@/services/auth'

// The page never talks to Supabase or the API in these tests: the sign-in service and the
// API helper the Dashboard uses are stubs whose answers each test sets.
vi.mock('@/services/auth', () => ({ signIn: vi.fn() }))
vi.mock('@/lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api')>()),
  apiFetch: vi.fn(),
}))
vi.mock('@/lib/supabase', () => ({ supabase: { auth: {} } }))

const signInMock = vi.mocked(signIn)

// Shows the current address, so a test can see where the page went.
function AddressProbe() {
  const location = useLocation()
  return <output data-testid="address">{location.pathname + location.search}</output>
}

function renderAt(address: string) {
  const user = userEvent.setup()
  render(
    <MemoryRouter initialEntries={[address]}>
      <AppRoutes />
      <AddressProbe />
    </MemoryRouter>,
  )
  return { user }
}

async function fillAndSubmit(user: ReturnType<typeof userEvent.setup>, email: string, password: string) {
  if (email) await user.type(screen.getByLabelText('Email'), email)
  if (password) await user.type(screen.getByLabelText('Password'), password)
  await user.click(screen.getByRole('button', { name: 'Sign in' }))
}

beforeEach(() => {
  signInMock.mockReset()
  signInMock.mockResolvedValue({ ok: false, reason: 'invalid' })
  vi.mocked(apiFetch).mockReset()
  vi.mocked(apiFetch).mockReturnValue(new Promise(() => {})) // the Dashboard's request never settles here
})

describe('Sign In page: what is on screen', () => {
  it('shows the app name, a Sign in heading, the two fields and the button', () => {
    renderAt('/login')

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

  it('starts with an empty message area', () => {
    renderAt('/login')

    expect(screen.getByRole('alert')).toBeEmptyDOMElement()
  })

  it('has no links (no sign-up or reset) and no signed-in top bar', () => {
    renderAt('/login')

    expect(screen.queryAllByRole('link')).toHaveLength(0)
    expect(screen.queryByText(/sign up|forgot|reset/i)).not.toBeInTheDocument()
    expect(screen.queryByRole('banner')).not.toBeInTheDocument()
  })
})

describe('Sign In page: empty fields are caught before anything is sent', () => {
  it('an empty email shows an error under the field and nothing is sent', async () => {
    const { user } = renderAt('/login')

    await fillAndSubmit(user, '', 'some-password')

    const email = screen.getByLabelText('Email')
    expect(email).toHaveAttribute('aria-invalid', 'true')
    expect(email).toHaveAccessibleDescription('Enter your email.')
    expect(signInMock).not.toHaveBeenCalled()
  })

  it('an email of only spaces counts as empty', async () => {
    const { user } = renderAt('/login')

    await fillAndSubmit(user, '   ', 'some-password')

    expect(screen.getByLabelText('Email')).toHaveAccessibleDescription('Enter your email.')
    expect(signInMock).not.toHaveBeenCalled()
  })

  it('an empty password shows an error under the field and nothing is sent', async () => {
    const { user } = renderAt('/login')

    await fillAndSubmit(user, 'admin@example.test', '')

    const password = screen.getByLabelText('Password')
    expect(password).toHaveAttribute('aria-invalid', 'true')
    expect(password).toHaveAccessibleDescription('Enter your password.')
    expect(signInMock).not.toHaveBeenCalled()
  })

  it('the field errors clear once the form is sent with both filled in', async () => {
    const { user } = renderAt('/login')

    await fillAndSubmit(user, '', '')
    expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true')

    await fillAndSubmit(user, 'admin@example.test', 'some-password')

    expect(screen.getByLabelText('Email')).not.toHaveAttribute('aria-invalid')
    expect(screen.getByLabelText('Password')).not.toHaveAttribute('aria-invalid')
  })
})

describe('Sign In page: sending the details', () => {
  it('passes what was typed to the sign-in service', async () => {
    const { user } = renderAt('/login')

    await fillAndSubmit(user, 'admin@example.test', 'some-password')

    expect(signInMock).toHaveBeenCalledWith('admin@example.test', 'some-password')
  })

  it('wrong details show exactly "Email or password is incorrect", whichever one was wrong', async () => {
    const { user } = renderAt('/login')

    await fillAndSubmit(user, 'unknown@example.test', 'some-password')
    expect(screen.getByRole('alert')).toHaveTextContent(/^Email or password is incorrect$/)

    await user.clear(screen.getByLabelText('Email'))
    await user.clear(screen.getByLabelText('Password'))
    await fillAndSubmit(user, 'admin@example.test', 'wrong-password')
    expect(screen.getByRole('alert')).toHaveTextContent(/^Email or password is incorrect$/)
    expect(screen.getByTestId('address')).toHaveTextContent(/^\/login$/)
  })

  it('any other failure shows a plain try-again message', async () => {
    signInMock.mockResolvedValue({ ok: false, reason: 'unexpected' })
    const { user } = renderAt('/login')

    await fillAndSubmit(user, 'admin@example.test', 'some-password')

    expect(screen.getByRole('alert')).toHaveTextContent(/^Sign-in failed, please try again\.$/)
  })

  it('a successful sign-in goes to the Dashboard', async () => {
    signInMock.mockResolvedValue({ ok: true })
    const { user } = renderAt('/login')

    await fillAndSubmit(user, 'admin@example.test', 'right-password')

    expect(await screen.findByTestId('address')).toHaveTextContent(/^\/dashboard$/)
    expect(screen.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeInTheDocument()
  })

  // jsdom never really submits a form, so the address alone can't show a leak. What protects the
  // password is that the page cancels the browser's own submit and that the form is never GET.
  it('cancels the browser submit and uses POST, so a password never lands in the URL', async () => {
    const { user } = renderAt('/login')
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
    expect(screen.getByRole('button', { name: 'Sign in' }).closest('form')).toHaveAttribute('method', 'post')
    expect(screen.getByTestId('address')).toHaveTextContent(/^\/login$/)
  })
})

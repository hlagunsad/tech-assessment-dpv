import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation } from 'react-router'
import { describe, expect, it } from 'vitest'
import { AppRoutes } from '@/AppRoutes'

// Shows the current address, so a test can see whether pressing Sign in changed it.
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

describe('Sign In skeleton at /login', () => {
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

  it('has an empty error area ready for the sign-in message', () => {
    renderAt('/login')

    expect(screen.getByRole('alert')).toBeEmptyDOMElement()
  })

  it('has no links (no sign-up or reset) and no signed-in top bar', () => {
    renderAt('/login')

    expect(screen.queryAllByRole('link')).toHaveLength(0)
    expect(screen.queryByText(/sign up|forgot|reset/i)).not.toBeInTheDocument()
    expect(screen.queryByRole('banner')).not.toBeInTheDocument()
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
      await user.type(screen.getByLabelText('Email'), 'someone@example.test')
      await user.type(screen.getByLabelText('Password'), 'not-a-real-password')
      await user.click(screen.getByRole('button', { name: 'Sign in' }))
    } finally {
      window.removeEventListener('submit', watchSubmit)
    }

    expect(browserSubmitCancelled).toBe(true)
    expect(screen.getByRole('button', { name: 'Sign in' }).closest('form')).toHaveAttribute('method', 'post')
    expect(screen.getByTestId('address')).toHaveTextContent(/^\/login$/)
  })
})

import { render, screen } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router'
import { describe, expect, it } from 'vitest'
import { AppRoutes } from '@/AppRoutes'

function AddressProbe() {
  return <output data-testid="address">{useLocation().pathname}</output>
}

function renderAt(address: string) {
  render(
    <MemoryRouter initialEntries={[address]}>
      <AppRoutes />
      <AddressProbe />
    </MemoryRouter>,
  )
}

describe('AppRoutes', () => {
  it('shows the component preview at /', () => {
    renderAt('/')

    expect(screen.getByRole('heading', { name: 'Component preview' })).toBeInTheDocument()
  })

  it('shows the Sign In page at /login', () => {
    renderAt('/login')

    expect(screen.getByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
  })

  it('sends an unknown address to / (TAH-17 points it at /dashboard later)', () => {
    renderAt('/no-such-page')

    expect(screen.getByTestId('address')).toHaveTextContent(/^\/$/)
    expect(screen.getByRole('heading', { name: 'Component preview' })).toBeInTheDocument()
  })
})

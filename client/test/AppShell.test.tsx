import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { AppShell } from '@/components/layout/AppShell'

describe('AppShell', () => {
  it('has a top bar with the app name and a main area holding the page', () => {
    render(
      <AppShell>
        <p>Page content</p>
      </AppShell>,
    )

    const topBar = screen.getByRole('banner')
    expect(within(topBar).getByText('Transport Ops')).toBeInTheDocument()

    const main = screen.getByRole('main')
    expect(within(main).getByText('Page content')).toBeInTheDocument()
  })

  it('puts the navigation it is given in the top bar', () => {
    render(
      <AppShell nav={<nav aria-label="Main">links</nav>}>
        <p>Page content</p>
      </AppShell>,
    )

    const topBar = screen.getByRole('banner')
    expect(within(topBar).getByRole('navigation', { name: 'Main' })).toBeInTheDocument()
  })

  it('puts whatever it is given as actions on the right of the top bar', () => {
    render(
      <AppShell actions={<button type="button">Sign out</button>}>
        <p>Page content</p>
      </AppShell>,
    )

    const topBar = screen.getByRole('banner')
    expect(within(topBar).getByRole('button', { name: 'Sign out' })).toBeInTheDocument()
  })

  it('renders an empty top-bar slot when no actions are given', () => {
    render(
      <AppShell>
        <p>Page content</p>
      </AppShell>,
    )

    expect(within(screen.getByRole('banner')).queryByRole('button')).not.toBeInTheDocument()
  })
})

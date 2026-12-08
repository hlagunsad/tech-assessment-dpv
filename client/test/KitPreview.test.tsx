import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { KitPreview } from '@/components/features/KitPreview'
import { Toaster } from '@/components/ui/toast'

// The app mounts one Toaster at the root (App.tsx); tests do the same around the preview.
function renderPreview() {
  const user = userEvent.setup()
  render(
    <Toaster>
      <KitPreview />
    </Toaster>,
  )
  return { user }
}

describe('KitPreview: sample table', () => {
  it('shows a header row and three fictional trips', () => {
    renderPreview()

    const table = screen.getByRole('table')
    const headers = within(table)
      .getAllByRole('columnheader')
      .map((cell) => cell.textContent)
    expect(headers).toEqual(['Trip', 'Date', 'Route', 'Status'])

    // one header row + three trip rows
    expect(within(table).getAllByRole('row')).toHaveLength(4)
  })

  it('shows each trip status as a badge', () => {
    renderPreview()

    const table = screen.getByRole('table')
    for (const status of ['Scheduled', 'Completed', 'Cancelled']) {
      expect(within(table).getByText(status)).toHaveAttribute('data-status', status)
    }
  })
})

describe('KitPreview: sample dialog', () => {
  it('opens with a title, closes on Escape and gives focus back to the button', async () => {
    const { user } = renderPreview()
    const openButton = screen.getByRole('button', { name: 'Open dialog' })

    await user.click(openButton)
    const dialog = await screen.findByRole('dialog', { name: 'Sample dialog' })
    expect(dialog).toBeVisible()

    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(openButton).toHaveFocus()
  })
})

describe('KitPreview: sample toast', () => {
  it('shows the toast text when the button is pressed', async () => {
    const { user } = renderPreview()

    await user.click(screen.getByRole('button', { name: 'Show toast' }))

    expect(await screen.findByText('Trip saved')).toBeInTheDocument()
  })
})

describe('KitPreview: sample select', () => {
  it('opens and picks a status', async () => {
    const { user } = renderPreview()
    const trigger = screen.getByRole('combobox', { name: 'Status' })

    await user.click(trigger)
    await user.click(await screen.findByRole('option', { name: 'Completed' }))

    await waitFor(() => expect(trigger).toHaveTextContent('Completed'))
  })
})

describe('KitPreview: sample field', () => {
  it('shows the error under the input and links it to the input for screen readers', () => {
    renderPreview()

    const input = screen.getByLabelText('Driver name')
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(input).toHaveAccessibleDescription('Enter the driver’s name.')
  })
})

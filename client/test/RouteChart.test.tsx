import { render } from '@testing-library/react'
import { cloneElement, type ReactElement } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { RouteChart } from '@/components/features/RouteChart'

// jsdom measures nothing, so Recharts' ResponsiveContainer would draw no chart at all. Here it is
// swapped for a fixed 600 x 280 box, so the real chart renders and its text can be read. How the
// chart looks is checked in the browser.
vi.mock('recharts', async (importOriginal) => {
  const recharts = await importOriginal<typeof import('recharts')>()
  return {
    ...recharts,
    ResponsiveContainer: ({ children }: { children: ReactElement<{ width?: number; height?: number }> }) =>
      cloneElement(children, { width: 600, height: 280 }),
  }
})

/** The labels on the dollar axis, in the order drawn. */
function dollarAxisLabels(container: HTMLElement) {
  return [...container.querySelectorAll('svg text')]
    .map((text) => text.textContent ?? '')
    .filter((label) => label.startsWith('$'))
}

function routes(revenue: string, operatingCost: string) {
  return [
    { routeId: 'a', routeName: 'Route A - Harbor Line', revenue, operatingCost },
    { routeId: 'b', routeName: 'Route B - University Express', revenue: '0.00', operatingCost: '0.00' },
  ]
}

describe('RouteChart dollar axis', () => {
  it('never repeats a label when the amounts are only a few dollars (no half-dollar steps)', () => {
    // An axis from $0 to $2 would otherwise step by 0.5, and whole-dollar labels would repeat.
    const { container } = render(<RouteChart byRoute={routes('1.50', '0.75')} />)

    const labels = dollarAxisLabels(container)
    expect(labels.length).toBeGreaterThan(1)
    expect(new Set(labels).size).toBe(labels.length)
  })

  it('never repeats a label when every column is $0', () => {
    const { container } = render(<RouteChart byRoute={routes('0.00', '0.00')} />)

    const labels = dollarAxisLabels(container)
    expect(labels.length).toBeGreaterThan(1)
    expect(new Set(labels).size).toBe(labels.length)
  })

  it('labels the seed amounts in whole dollars', () => {
    const { container } = render(<RouteChart byRoute={routes('4990.00', '3410.50')} />)

    expect(dollarAxisLabels(container)).toEqual(['$0', '$1,500', '$3,000', '$4,500', '$6,000'])
  })
})

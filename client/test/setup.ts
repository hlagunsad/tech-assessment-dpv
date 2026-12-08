import '@testing-library/jest-dom/vitest'
import { cleanup, configure } from '@testing-library/react'
import { afterEach } from 'vitest'

// findBy… and waitFor give up after 1 second by default. The first full-app render in a test file
// (router, session, top bar, Base UI parts) can take longer than that in jsdom while the other test
// files run in parallel: the first Trips page test takes about 1.4 seconds there and timed out about one
// run in three. 3 seconds leaves room; a test still fails if what it waits for never comes.
configure({ asyncUtilTimeout: 3000 })

// jsdom has no ResizeObserver, and the Dashboard chart's ResponsiveContainer (Recharts) needs one.
// This stand-in never reports a size, so charts keep their starting size in tests. How the chart
// is drawn is checked in the browser; the tests check the legend and the table of numbers.
class NoResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver ??= NoResizeObserver as unknown as typeof ResizeObserver

// Unmount what each test rendered, so dialogs and toasts from one test never leak into the next.
afterEach(() => {
  cleanup()
})

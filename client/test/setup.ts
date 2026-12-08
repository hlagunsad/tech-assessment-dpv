import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

// Unmount what each test rendered, so dialogs and toasts from one test never leak into the next.
afterEach(() => {
  cleanup()
})

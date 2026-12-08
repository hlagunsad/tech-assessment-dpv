import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    // Only real test files; never pick up compiled copies in dist/.
    include: ['test/**/*.test.ts'],
  },
})

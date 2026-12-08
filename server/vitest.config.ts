import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    // Only real test files; never pick up compiled copies in dist/.
    include: ['test/**/*.test.ts'],
    // The trips tests start an in-process Postgres (PGlite) per file; with several files starting
    // at once that can take longer than the default 10 s on a busy machine.
    hookTimeout: 30_000,
  },
})

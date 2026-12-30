import { defineConfig } from 'vitest/config'

export default defineConfig({
    test: {
        include: ['packages/*/test/**/*.test.{ts,tsx}'],
        // The copier is tried on the clock of the mock.
        testTimeout: 15_000,
    },
})

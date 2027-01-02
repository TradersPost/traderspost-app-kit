import { defineConfig, devices } from '@playwright/test'

const isCI = Boolean(process.env.CI)

export default defineConfig({
    testDir: 'e2e',
    timeout: 20_000,
    forbidOnly: isCI,
    reporter: isCI ? [['list'], ['html', { open: 'never' }]] : 'list',
    use: {
        ...devices['Desktop Chrome'],
        baseURL: 'http://127.0.0.1:8897',
        viewport: { width: 1440, height: 800 },
        trace: 'retain-on-failure',
    },
    webServer: {
        command: 'node e2e/serve.ts --built',
        url: 'http://127.0.0.1:8897',
        reuseExistingServer: false,
    },
})

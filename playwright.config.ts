import { defineConfig, devices } from '@playwright/test';

// ARCH §16.4 – builds the app and runs it on port 3100 against its own database (e2e.db).
export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  use: { baseURL: 'http://localhost:3100' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'npm run build && npm run db:deploy && npm start',
    port: 3100,
    reuseExistingServer: false,
    timeout: 180_000,
    env: {
      PORT: '3100',
      NODE_ENV: 'production',
      DATABASE_URL: 'file:./e2e.db',
      SR_COUNTDOWN_MS: '1500',
      SR_LOBBY_FILL_MS: '1000',
      SR_FIXED_PASSAGE_ID: 'test-short',
    },
  },
});

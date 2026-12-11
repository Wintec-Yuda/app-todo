import { defineConfig, devices } from '@playwright/test';

/**
 * E2E web (docs/testing.md): dijalankan manual sebelum rilis, terhadap app yang sudah jalan
 * (`docker compose up -d --build`). Alamat bisa diganti lewat E2E_WEB_URL dan MAILPIT_URL.
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: 'list',
  timeout: 60_000,
  use: {
    baseURL: process.env.E2E_WEB_URL ?? 'http://localhost:3001',
    locale: 'id-ID',
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});

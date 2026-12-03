import { existsSync } from 'node:fs'
import { defineConfig } from '@playwright/test'

// Use a system-provided Chromium when there is one (CI images), otherwise Playwright's own.
const systemChromium = '/opt/pw-browsers/chromium'

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  use: {
    baseURL: 'http://localhost:4173',
    viewport: { width: 1280, height: 800 },
    launchOptions: {
      ...(existsSync(systemChromium) ? { executablePath: systemChromium } : {}),
      // Without a UTF-8 locale, headless Chromium on Linux renames Korean download names to "download".
      env: { ...process.env, LANG: 'C.UTF-8', LC_ALL: 'C.UTF-8' } as Record<string, string>,
    },
  },
  webServer: {
    command: 'npm run preview -- --port 4173 --strictPort',
    url: 'http://localhost:4173',
    reuseExistingServer: true,
  },
})

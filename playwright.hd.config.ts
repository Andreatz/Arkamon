import { defineConfig } from '@playwright/test'
import desktop from './playwright.desktop.config'

export default defineConfig({ ...desktop,
  // Avoid recording the whole 2K canvas during frame sampling on software renderers.
  use: { ...desktop.use, trace: 'off', launchOptions: { args: ['--disable-gpu'] } },
  testIgnore: [], testMatch: '**/offline-hd.spec.ts',
  reporter: 'list', outputDir: 'output/desktop-hd-tests',
  webServer: {
    command: 'node scripts/serve-desktop-verification.mjs dist-desktop-hd dist-desktop-hd-resources',
    url: 'http://127.0.0.1:3019/', reuseExistingServer: false, timeout: 30_000,
  },
})

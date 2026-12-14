import { defineConfig, devices } from '@playwright/test'

// Local proof of the real production bundle against its not-yet-published media
// revision. The spec substitutes only that exact revision's verified files.
export default defineConfig({
  // Database forms run at native speed alongside VFX and original portrait
  // coverage. Reserve time for serial playback and decoding.
  testDir: './e2e-native-release', timeout: 120_000, globalTimeout: 40 * 60_000,
  expect: { timeout: 15_000 }, workers: 1, retries: 0,
  reporter: [['list'], ['json', { outputFile: 'output/ci/compiled-native.json' }]],
  outputDir: 'output/ci/compiled-native-results',
  use: { baseURL: 'http://127.0.0.1:3067/Arkamon/', trace: 'retain-on-failure', screenshot: 'only-on-failure', reducedMotion: 'no-preference' },
  projects: [{ name: 'compiled-native-chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: { command: 'node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port 3067 --strictPort --base /Arkamon/', url: 'http://127.0.0.1:3067/Arkamon/', reuseExistingServer: false, timeout: 60_000 },
})

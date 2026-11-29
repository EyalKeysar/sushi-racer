import { defineConfig } from '@playwright/test';
import base from './playwright.config';

// The same tests in the installed Edge, so no browser download is needed.
export default defineConfig({
  ...base,
  projects: [{ name: 'chromium', use: { channel: 'msedge' } }],
});

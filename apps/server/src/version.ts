import { readFileSync } from 'node:fs';

// src/version.ts and the bundled dist/index.js are both one level below apps/server,
// so this relative URL resolves to apps/server/package.json in dev, tests and production.
export const VERSION = (
  JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as {
    version: string;
  }
).version;

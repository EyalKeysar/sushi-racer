import os from 'node:os';
import path from 'node:path';
import { defineConfig } from 'vitest/config';

// Each test run gets its own fresh SQLite file in the OS temp dir (never the dev DB).
const testDbFile = path.join(os.tmpdir(), `sushi-racer-test-${process.pid}-${Date.now()}.db`);
const testDbUrl = `file:${testDbFile.replace(/\\/g, '/')}`;
process.env.SR_TEST_DB_FILE = testDbFile;
process.env.SR_TEST_DB_URL = testDbUrl;

export default defineConfig({
  test: {
    environment: 'node',
    globalSetup: ['./test/globalSetup.ts'],
    setupFiles: ['./test/setup.ts'],
    pool: 'forks',
    poolOptions: { forks: { singleFork: true } },
    env: {
      DATABASE_URL: testDbUrl,
      NODE_ENV: 'test',
      LOG_LEVEL: 'error',
      // every test request comes from one address; the guest limit has its own test
      SR_NEW_GUESTS_PER_10_MIN: '100000',
    },
  },
});

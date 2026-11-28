import { execSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/**
 * Apply migrations to a brand-new temp SQLite file created for this test run
 * (non-destructive `migrate deploy`; the dev database is never touched).
 */
export default function setup() {
  const url = process.env.SR_TEST_DB_URL;
  const file = process.env.SR_TEST_DB_FILE;
  if (!url || !file) throw new Error('SR_TEST_DB_URL not set by vitest.config.ts');
  const cwd = fileURLToPath(new URL('..', import.meta.url));
  execSync('npx prisma migrate deploy', {
    cwd,
    stdio: 'pipe',
    env: { ...process.env, DATABASE_URL: url },
  });
  return () => {
    for (const f of [file, `${file}-journal`, `${file}-wal`, `${file}-shm`]) {
      rmSync(f, { force: true });
    }
  };
}

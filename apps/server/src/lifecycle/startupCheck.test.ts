import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { prisma } from '../db';
import { MIGRATIONS_DIR, startupProblems } from './startupCheck';

const temps: string[] = [];
const tempDir = () => {
  const d = mkdtempSync(path.join(os.tmpdir(), 'sr-check-'));
  temps.push(d);
  return d;
};
afterEach(() => {
  for (const d of temps.splice(0)) rmSync(d, { recursive: true, force: true });
});

describe('startupProblems', () => {
  it('finds nothing wrong with the migrated test database', async () => {
    expect(await startupProblems({ prisma, production: false, webDistDir: tempDir() })).toEqual([]);
  });

  it('names a migration the database does not have', async () => {
    const dir = tempDir();
    mkdirSync(path.join(dir, '20991231000000_future'));
    const problems = await startupProblems({
      prisma,
      production: false,
      webDistDir: dir,
      migrationsDir: dir,
    });
    expect(problems).toEqual([expect.stringMatching(/20991231000000_future.*db:deploy/)]);
  });

  it('wants a web build in production', async () => {
    const problems = await startupProblems({ prisma, production: true, webDistDir: tempDir() });
    expect(problems).toEqual([expect.stringContaining('npm run build')]);
  });

  it('reports a database that cannot be read', async () => {
    const broken = {
      $queryRawUnsafe: () => Promise.reject(new Error('no such table')),
    } as unknown as typeof prisma;
    const problems = await startupProblems({ prisma: broken, production: false, webDistDir: '' });
    expect(problems).toEqual([expect.stringContaining('db:deploy')]);
  });
});

describe('MIGRATIONS_DIR', () => {
  it('is the real migrations folder', () => {
    expect(MIGRATIONS_DIR).toBe(path.resolve(__dirname, '../../prisma/migrations'));
  });
});

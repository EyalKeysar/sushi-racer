import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { PrismaClient } from '@prisma/client';

// apps/server/prisma/migrations, seen from src/lifecycle/ (dev) or from the bundled dist/index.js
export const MIGRATIONS_DIR = ['../../prisma/migrations', '../prisma/migrations']
  .map((p) => fileURLToPath(new URL(p, import.meta.url)))
  .find((p) => existsSync(p));

export interface StartupCheckOptions {
  prisma: Pick<PrismaClient, '$queryRawUnsafe'>;
  production: boolean;
  webDistDir: string;
  migrationsDir?: string;
}

/**
 * R04 – problems that would make the server fail later, each as one sentence saying what to do.
 * An empty list means all is well.
 */
export async function startupProblems(opts: StartupCheckOptions): Promise<string[]> {
  const problems: string[] = [];
  let applied: Set<string>;
  try {
    const rows = await opts.prisma.$queryRawUnsafe<{ migration_name: string }[]>(
      'SELECT migration_name FROM _prisma_migrations WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL',
    );
    applied = new Set(rows.map((r) => r.migration_name));
  } catch {
    return ['The database cannot be opened or is not set up. Run: npm run db:deploy'];
  }

  const dir = opts.migrationsDir ?? MIGRATIONS_DIR;
  if (dir) {
    const missing = readdirSync(dir, { withFileTypes: true })
      .filter((d) => d.isDirectory() && !applied.has(d.name))
      .map((d) => d.name);
    if (missing.length > 0) {
      problems.push(
        `The database is missing ${missing.length} update(s) (${missing.join(', ')}). Run: npm run db:deploy`,
      );
    }
  }

  if (opts.production && !existsSync(path.join(opts.webDistDir, 'index.html'))) {
    problems.push(`The web app is not built (${opts.webDistDir}). Run: npm run build`);
  }
  return problems;
}

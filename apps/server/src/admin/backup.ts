import { chmodSync, existsSync, mkdirSync, readdirSync, rmSync, statSync } from 'node:fs';
import path from 'node:path';
import type { PrismaClient } from '@prisma/client';

const pad = (n: number) => String(n).padStart(2, '0');

/** `YYYYMMDD-HHmmss` in local time. */
function stamp(d: Date) {
  return (
    `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}` +
    `-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`
  );
}

/**
 * ARCH §17.4 – consistent copy of the SQLite database into `dir`; safe while the server is
 * running. Returns the path of the new file.
 */
export async function backupDatabase(
  prisma: PrismaClient,
  dir: string,
  now = new Date(),
  prefix = 'sushi',
): Promise<string> {
  // backups hold password hashes: only the server's own account may read them (Linux, macOS,
  // Docker; on Windows the folder's permissions apply, see README-OFFLINE.txt)
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const base = path.join(dir, `${prefix}-${stamp(now)}`);
  let file = `${base}.db`;
  // SQLite will not overwrite, so a second backup in the same second gets a number
  for (let n = 2; existsSync(file); n++) file = `${base}-${n}.db`;
  // VACUUM INTO takes a string literal, not a bound parameter: escape quotes
  await prisma.$executeRawUnsafe(`VACUUM INTO '${file.replace(/'/g, "''")}'`);
  chmodSync(file, 0o600);
  return file;
}

/** R06 – automatic backups are named `sushi-auto-<stamp>.db`; manual ones never match this */
export const AUTO_PREFIX = 'sushi-auto';
const AUTO_FILE = /^sushi-auto-\d{8}-\d{6}(-\d+)?\.db$/;

/** the automatic backups in `dir`, newest first */
export function autoBackups(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((name) => AUTO_FILE.test(name))
    .sort()
    .reverse()
    .map((name) => path.join(dir, name));
}

/** when the newest automatic backup was written, or null */
export function lastAutoBackupAt(dir: string): Date | null {
  const [newest] = autoBackups(dir);
  return newest ? statSync(newest).mtime : null;
}

/** delete the oldest automatic backups beyond `keep`; returns what was deleted */
export function pruneAutoBackups(dir: string, keep: number): string[] {
  const old = autoBackups(dir).slice(Math.max(0, keep));
  for (const file of old) rmSync(file, { force: true });
  return old;
}

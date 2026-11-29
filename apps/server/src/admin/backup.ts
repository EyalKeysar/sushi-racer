import { existsSync, mkdirSync } from 'node:fs';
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
): Promise<string> {
  mkdirSync(dir, { recursive: true });
  const base = path.join(dir, `sushi-${stamp(now)}`);
  let file = `${base}.db`;
  // SQLite will not overwrite, so a second backup in the same second gets a number
  for (let n = 2; existsSync(file); n++) file = `${base}-${n}.db`;
  // VACUUM INTO takes a string literal, not a bound parameter: escape quotes
  await prisma.$executeRawUnsafe(`VACUUM INTO '${file.replace(/'/g, "''")}'`);
  return file;
}

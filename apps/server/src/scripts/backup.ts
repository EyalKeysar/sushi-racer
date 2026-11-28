import { mkdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { PrismaClient } from '@prisma/client';

const pad = (n: number) => String(n).padStart(2, '0');

/** `YYYYMMDD-HHmmss` in local time. */
function stamp(d: Date) {
  return (
    `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}` +
    `-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`
  );
}

/** ARCH §17.4 – consistent copy of the SQLite database; safe while the server is running. */
async function main(prisma: PrismaClient) {
  const dir = fileURLToPath(new URL('../../backups', import.meta.url));
  mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `sushi-${stamp(new Date())}.db`);
  // VACUUM INTO takes a string literal, not a bound parameter: escape quotes
  await prisma.$executeRawUnsafe(`VACUUM INTO '${file.replace(/'/g, "''")}'`);
  console.log(`Backup written to ${file} (${Math.ceil(statSync(file).size / 1024)} KB)`);
}

const prisma = new PrismaClient();
main(prisma)
  .catch((err: unknown) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());

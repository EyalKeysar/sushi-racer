import { statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { PrismaClient } from '@prisma/client';
import { backupDatabase } from '../admin/backup';

// two levels below apps/server both here and in the offline package's dist/scripts
const dir = process.env.SR_BACKUP_DIR || fileURLToPath(new URL('../../backups', import.meta.url));

/** npm run db:backup -w @sushi/server */
async function main(prisma: PrismaClient) {
  const file = await backupDatabase(prisma, dir);
  console.log(`Backup written to ${file} (${Math.ceil(statSync(file).size / 1024)} KB)`);
}

const prisma = new PrismaClient();
main(prisma)
  .catch((err: unknown) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());

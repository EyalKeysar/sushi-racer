import { statSync } from 'node:fs';
import { PrismaClient } from '@prisma/client';
import { backupDatabase } from '../admin/backup';
import { config } from '../config';

/** npm run db:backup -w @sushi/server */
async function main(prisma: PrismaClient) {
  const file = await backupDatabase(prisma, config.BACKUP_DIR);
  console.log(`Backup written to ${file} (${Math.ceil(statSync(file).size / 1024)} KB)`);
}

const prisma = new PrismaClient();
main(prisma)
  .catch((err: unknown) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());

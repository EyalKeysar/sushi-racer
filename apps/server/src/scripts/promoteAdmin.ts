import { PrismaClient } from '@prisma/client';
import { promoteAdmin } from './promote';

/** npm run admin:promote -w @sushi/server -- <username>  (the only way to make an admin) */
async function main(prisma: PrismaClient): Promise<number> {
  const [username] = process.argv.slice(2);
  if (!username) {
    console.error('Usage: admin:promote -- <username>');
    return 1;
  }
  const name = await promoteAdmin(prisma, username);
  if (!name) {
    console.error(`No user named ${username}`);
    return 1;
  }
  console.log(`${name} is now an admin`);
  return 0;
}

const prisma = new PrismaClient();
main(prisma)
  .then((code) => {
    process.exitCode = code;
  })
  .catch((err: unknown) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());

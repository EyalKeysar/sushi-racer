import { PrismaClient } from '@prisma/client';
import { resetPassword } from './reset';

/** ARCH §14.3 – admin CLI: npm run admin:reset-password -w @sushi/server -- <user> <password> */
async function main(prisma: PrismaClient): Promise<number> {
  const [username, password] = process.argv.slice(2);
  if (!username || !password) {
    console.error('Usage: admin:reset-password -- <username> <newPassword>');
    return 1;
  }
  const result = await resetPassword(prisma, username, password);
  if (!result.ok) {
    console.error(result.error);
    return 1;
  }
  console.log(`Password reset for ${result.username}`);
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

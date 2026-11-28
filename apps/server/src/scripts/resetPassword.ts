import { PrismaClient } from '@prisma/client';
import { isValidPassword, PASSWORD_MAX, PASSWORD_MIN } from '@sushi/shared';
import { hashPassword } from '../auth/password';

/** ARCH §14.3 – admin CLI: npm run admin:reset-password -w @sushi/server -- <user> <password> */
async function main(prisma: PrismaClient): Promise<number> {
  const [username, password] = process.argv.slice(2);
  if (!username || !password) {
    console.error('Usage: admin:reset-password -- <username> <newPassword>');
    return 1;
  }
  if (!isValidPassword(password)) {
    console.error(`Password must be ${PASSWORD_MIN}–${PASSWORD_MAX} characters`);
    return 1;
  }
  const user = await prisma.user.findUnique({
    where: { usernameLower: username.toLowerCase() },
  });
  if (!user) {
    console.error(`No user named ${username}`);
    return 1;
  }
  const passwordHash = await hashPassword(password);
  await prisma.$transaction([
    prisma.user.update({ where: { id: user.id }, data: { passwordHash } }),
    prisma.session.deleteMany({ where: { userId: user.id } }),
  ]);
  console.log(`Password reset for ${user.username}`);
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

import { PrismaClient } from '@prisma/client';
import { createSecretPrompt } from './askHidden';
import { resetPassword } from './reset';

/**
 * ARCH §14.3 – admin CLI: npm run admin:reset-password -w @sushi/server -- <user>
 * The new password is asked for without echo, never taken from the command line, where it would
 * stay in the shell history and be visible to other users of the machine.
 */
async function main(prisma: PrismaClient): Promise<number> {
  const [username, extra] = process.argv.slice(2);
  if (!username || extra !== undefined) {
    console.error('Usage: admin:reset-password -- <username>   (the password is asked for)');
    return 1;
  }
  const prompt = createSecretPrompt();
  const password = await prompt.ask('New password: ');
  const again = await prompt.ask('Type it again: ');
  prompt.close();
  if (password !== again) {
    console.error('The two passwords are different. Nothing was changed.');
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

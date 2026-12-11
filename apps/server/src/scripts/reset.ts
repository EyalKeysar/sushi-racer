import type { PrismaClient } from '@prisma/client';
import { isValidPassword, PASSWORD_MAX, PASSWORD_MIN } from '@sushi/shared';
import { isCommonPassword } from '../auth/commonPasswords';
import { hashPassword } from '../auth/password';

export type ResetResult = { ok: true; username: string } | { ok: false; error: string };

/**
 * ARCH §14.3 – sets a new password and signs the account out everywhere. With no email on an
 * offline install, this is how a locked-out player (or admin) gets back in.
 */
export async function resetPassword(
  prisma: PrismaClient,
  username: string,
  password: string,
): Promise<ResetResult> {
  if (!isValidPassword(password)) {
    return { ok: false, error: `Password must be ${PASSWORD_MIN}–${PASSWORD_MAX} characters` };
  }
  if (isCommonPassword(password)) {
    return { ok: false, error: 'That password is too common. Pick another one.' };
  }
  const user = await prisma.user.findUnique({ where: { usernameLower: username.toLowerCase() } });
  if (!user) return { ok: false, error: `No user named ${username}` };
  const passwordHash = await hashPassword(password);
  await prisma.$transaction([
    prisma.user.update({ where: { id: user.id }, data: { passwordHash } }),
    prisma.session.deleteMany({ where: { userId: user.id } }),
  ]);
  return { ok: true, username: user.username };
}

import type { PrismaClient } from '@prisma/client';

/** Makes an account an admin. Returns its name, or null if there is no such account. */
export async function promoteAdmin(prisma: PrismaClient, username: string): Promise<string | null> {
  const user = await prisma.user.findUnique({ where: { usernameLower: username.toLowerCase() } });
  if (!user) return null;
  await prisma.user.update({ where: { id: user.id }, data: { role: 'admin' } });
  return user.username;
}

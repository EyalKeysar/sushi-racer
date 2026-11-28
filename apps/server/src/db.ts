import { PrismaClient } from '@prisma/client';

export const prisma = new PrismaClient();

/** Enable SQLite write-ahead logging (better concurrent reads). Call once at boot. */
export async function enableWal(): Promise<void> {
  await prisma.$queryRawUnsafe('PRAGMA journal_mode = WAL;');
}

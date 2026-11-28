import { randomInt, randomUUID } from 'node:crypto';
import type { Guest, PrismaClient } from '@prisma/client';
import { GUEST_WORDS } from '@sushi/shared';

export function generateGuestName(): string {
  const word = GUEST_WORDS[randomInt(GUEST_WORDS.length)] ?? 'Wasabi';
  return `Guest ${word} ${randomInt(100, 1000)}`;
}

export function createGuest(prisma: PrismaClient): Promise<Guest> {
  return prisma.guest.create({ data: { id: randomUUID(), displayName: generateGuestName() } });
}

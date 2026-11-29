import type { Passage, PrismaClient } from '@prisma/client';
import { HttpError } from '../http/errors';

/** Refuses to switch off or remove the last playable prose passage. */
export async function keepOnePlayable(prisma: PrismaClient, going: Passage): Promise<void> {
  if (going.kind !== 'prose') return;
  const others = await prisma.passage.count({
    where: { id: { not: going.id }, kind: 'prose', active: true, disabled: false },
  });
  if (others === 0) {
    throw new HttpError(409, 'BAD_STATE', 'At least one passage must stay on.');
  }
}

import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { GUEST_TTL_MS } from '@sushi/shared';
import { prisma } from '../db';
import { seedPassages } from '../scripts/seedPassages';
import { createResult, createUser } from '../../test/fixtures';
import { cleanUp } from './cleanup';

const NOW = Date.UTC(2030, 0, 1);
const OLD = new Date(NOW - GUEST_TTL_MS - 1000);

const guest = (createdAt: Date) =>
  prisma.guest.create({ data: { id: randomUUID(), displayName: 'G', createdAt } });

describe('cleanUp', () => {
  beforeAll(() => seedPassages(prisma));

  it('deletes expired sessions and keeps live ones', async () => {
    const user = await createUser('clean');
    const expired = await prisma.session.create({
      data: { tokenHash: randomUUID(), userId: user.id, expiresAt: new Date(NOW - 1) },
    });
    const live = await prisma.session.create({
      data: { tokenHash: randomUUID(), userId: user.id, expiresAt: new Date(NOW + 1000) },
    });
    await cleanUp(prisma, NOW);
    expect(await prisma.session.findUnique({ where: { id: expired.id } })).toBeNull();
    expect(await prisma.session.findUnique({ where: { id: live.id } })).not.toBeNull();
  });

  it('deletes only old, empty, unclaimed guests', async () => {
    const empty = await guest(OLD);
    const fresh = await guest(new Date(NOW - 1000));
    const raced = await guest(OLD);
    await createResult({ guestId: raced.id, wpm: 40, mode: 'PRACTICE' });
    const played = await guest(OLD);
    await prisma.gameResult.create({
      data: { guestId: played.id, game: 'ENDLESS', score: 1, durationMs: 1 },
    });
    const daily = await guest(OLD);
    await prisma.dailyAttempt.create({
      data: { date: '2029-12-31', identityKey: `g:${daily.id}` },
    });
    const user = await createUser('claimer');
    const claimed = await prisma.guest.create({
      data: { id: randomUUID(), displayName: 'C', createdAt: OLD, claimedByUserId: user.id },
    });

    await cleanUp(prisma, NOW);
    const left = new Set((await prisma.guest.findMany({ select: { id: true } })).map((g) => g.id));
    expect(left.has(empty.id)).toBe(false);
    for (const g of [fresh, raced, played, daily, claimed]) expect(left.has(g.id)).toBe(true);
  });
});

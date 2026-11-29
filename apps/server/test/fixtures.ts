import { randomUUID } from 'node:crypto';
import { prisma } from '../src/db';

/** A new account. Random names: every test file shares one database. */
export function createUser(prefix = 'fx') {
  const username = `${prefix.slice(0, 11)}_${randomUUID().slice(0, 8)}`;
  return prisma.user.create({
    data: { username, usernameLower: username.toLowerCase(), passwordHash: 'unused' },
  });
}

export interface ResultInput {
  userId?: string;
  guestId?: string;
  mode?: 'PUBLIC' | 'PRIVATE' | 'PRACTICE';
  wpm: number;
  accuracy?: number | null;
  place?: number | null;
  finished?: boolean;
  racerCount?: number;
  isBot?: boolean;
  ranked?: boolean;
  createdAt?: Date;
}

/** One Race row plus one RaceResult (passages must be seeded). */
export async function createResult(r: ResultInput) {
  const mode = r.mode ?? 'PUBLIC';
  const createdAt = r.createdAt ?? new Date();
  const finished = r.finished ?? true;
  await prisma.race.create({
    data: {
      id: randomUUID(),
      mode,
      passageId: 'thoreau-walden-1',
      racerCount: r.racerCount ?? (mode === 'PRACTICE' ? 1 : 3),
      startedAt: createdAt,
      endedAt: createdAt,
      results: {
        create: {
          userId: r.userId,
          guestId: r.guestId,
          isBot: r.isBot ?? false,
          ranked: r.ranked ?? true,
          displayName: 'x',
          sushi: 'tamago',
          mode,
          slot: 0,
          place: r.place ?? null,
          finished,
          wpm: r.wpm,
          accuracy: r.accuracy === undefined ? 100 : r.accuracy,
          durationMs: finished ? 1000 : null,
          progressChars: 10,
          createdAt,
        },
      },
    },
  });
}

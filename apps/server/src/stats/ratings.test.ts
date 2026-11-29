import { beforeAll, describe, expect, it } from 'vitest';
import { mulberry32, type Identity } from '@sushi/shared';
import { prisma } from '../db';
import { Race } from '../race/Race';
import { createResult, createUser } from '../../test/fixtures';
import { makeDeps } from '../../test/helpers';
import { createRatings } from './ratings';

describe('bot pacing (ARCH §12.3)', () => {
  beforeAll(async () => {
    await makeDeps(); // seeds passages
  });

  it('rates a user by the last 10 finished races, guests as 40', async () => {
    const user = await createUser('rated');
    for (let i = 0; i < 12; i++) {
      await createResult({
        userId: user.id,
        wpm: i < 2 ? 5 : 100, // the two oldest fall outside the window
        createdAt: new Date(Date.UTC(2026, 0, 1, 0, i)),
      });
    }
    const ratings = createRatings(prisma);
    const identity: Identity = { kind: 'user', id: user.id, displayName: 'r', sushi: 'inari' };
    await ratings.refresh(identity);
    expect(ratings.get(identity)).toBe(100);
    expect(ratings.get({ ...identity, kind: 'guest' })).toBe(40);
  });

  it('paces bots around the mean rating of the humans in the race', () => {
    const race = new Race({
      mode: 'PRIVATE',
      passage: {
        id: 'p',
        text: 'a few words here',
        title: 't',
        author: 'a',
        year: 1,
        kind: 'prose',
        language: null,
      },
      timings: { countdownMs: 5000, lobbyFillMs: 8000 },
      emitter: { toSocket: () => {} },
      rng: mulberry32(3),
      ratingOf: (id) => (id.id === 'fast' ? 140 : 60),
    });
    race.addHuman({ kind: 'user', id: 'fast', displayName: 'f', sushi: 'inari' }, 's1');
    race.addHuman({ kind: 'user', id: 'slow', displayName: 's', sushi: 'inari' }, 's2');
    for (let i = 0; i < 6; i++) {
      const bot = race.addBot().bot!;
      expect(bot.targetWpm).toBeGreaterThanOrEqual(75); // 100 × 0.75
      expect(bot.targetWpm).toBeLessThanOrEqual(115);
    }
  });
});

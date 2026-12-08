import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Identity } from '@sushi/shared';
import { prisma } from '../db';
import { PassageService } from '../passages/passageService';
import { seedPassages } from '../scripts/seedPassages';
import { RaceManager } from './RaceManager';

const guest = (n: number): Identity => ({
  kind: 'guest',
  id: `tim${n}`,
  displayName: `Guest ${n}`,
  sushi: 'inari',
});

describe('RaceManager timers', () => {
  let passages: PassageService;
  beforeAll(async () => {
    await seedPassages(prisma);
    passages = new PassageService(prisma);
    await passages.loadAll();
  });
  beforeEach(() => vi.useFakeTimers({ now: 5_000_000 }));
  afterEach(() => vi.useRealTimers());

  const make = () =>
    new RaceManager({
      emitter: { toSocket: () => {} },
      passages,
      timings: { countdownMs: 5000, lobbyFillMs: 8000 },
    });

  it('dispose() stops every timer, in every state of a race', () => {
    const m = make();
    m.joinPublic(guest(1), 's1'); // a public race in its lobby
    m.disconnect('s1'); // lobby grace timer
    m.joinPublic(guest(2), 's2');
    vi.advanceTimersByTime(8000 + 5000); // that race is now RACING
    m.joinPublic(guest(3), 's3'); // a new lobby
    m.rooms.create(guest(4)); // an empty private room: idle timer
    expect(m.pendingTimers).toBeGreaterThan(0);
    m.dispose();
    expect(m.racesByChannel.size).toBe(0);
    expect(m.pendingTimers).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('a deleted race takes its lobby grace timer with it', () => {
    const m = make();
    const snap = m.joinPublic(guest(5), 's5');
    m.disconnect('s5');
    const race = m.racesByChannel.get(snap.channelId)!;
    m.deleteRace(race);
    expect(m.pendingTimers).toBe(0);
    expect(() => vi.advanceTimersByTime(60_000)).not.toThrow();
  });
});

describe('RaceManager while the server is closing', () => {
  let passages: PassageService;
  beforeAll(async () => {
    await seedPassages(prisma);
    passages = new PassageService(prisma);
    await passages.loadAll();
  });

  it('refuses public races, new rooms and starts', () => {
    const m = new RaceManager({
      emitter: { toSocket: () => {} },
      passages,
      timings: { countdownMs: 5000, lobbyFillMs: 8000 },
    });
    m.closing.begin();
    expect(() => m.joinPublic(guest(9), 's9')).toThrow(/closing/);
    expect(() => m.rooms.create(guest(9))).toThrow(/closing/);
    m.dispose();
  });
});

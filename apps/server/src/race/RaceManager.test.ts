import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Identity } from '@sushi/shared';
import { prisma } from '../db';
import { PassageService } from '../passages/passageService';
import { seedPassages } from '../scripts/seedPassages';
import { RaceManager } from './RaceManager';

const guest = (n: number): Identity => ({
  kind: 'guest',
  id: `mgr${n}`,
  displayName: `Guest ${n}`,
  sushi: 'inari',
});

describe('RaceManager', () => {
  let passages: PassageService;
  beforeAll(async () => {
    await seedPassages(prisma);
    passages = new PassageService(prisma);
    await passages.loadAll();
  });
  beforeEach(() => vi.useFakeTimers({ now: 5_000_000 }));
  afterEach(() => vi.useRealTimers());

  function make() {
    const onRaceFinished = vi.fn();
    const m = new RaceManager({
      emitter: { toSocket: () => {} },
      passages,
      timings: { countdownMs: 5000, lobbyFillMs: 8000 },
      onRaceFinished,
    });
    return { m, onRaceFinished };
  }

  it('puts two early joiners in the same race and a late one in a new race', () => {
    const { m } = make();
    const a = m.joinPublic(guest(1), 's1');
    const b = m.joinPublic(guest(2), 's2');
    expect(b.channelId).toBe(a.channelId);
    vi.advanceTimersByTime(8000 + 5000); // now RACING
    const c = m.joinPublic(guest(3), 's3');
    expect(c.channelId).not.toBe(a.channelId);
    expect(m.stats().racesRunning).toBe(1);
  });

  it('a late joiner during countdown takes a free slot', () => {
    const { m } = make();
    const a = m.joinPublic(guest(1), 's1');
    vi.advanceTimersByTime(8000); // COUNTDOWN with 2 bots, 5 s left
    const b = m.joinPublic(guest(2), 's2');
    expect(b.channelId).toBe(a.channelId);
    expect(b.racers).toHaveLength(4);
  });

  it('a late joiner into a full countdown race replaces a bot', () => {
    const { m } = make();
    const a = m.joinPublic(guest(1), 's1');
    vi.advanceTimersByTime(8000);
    const race = m.racesByChannel.get(a.channelId)!;
    race.addBot();
    race.addBot(); // 5 racers: 1 human + 4 bots
    const b = m.joinPublic(guest(2), 's2');
    expect(b.channelId).toBe(a.channelId);
    expect(b.racers).toHaveLength(5);
    expect(b.racers.filter((r) => r.isBot)).toHaveLength(3);
  });

  it('rejoining from another tab reattaches the same racer', () => {
    const { m } = make();
    const a = m.joinPublic(guest(1), 's1');
    const again = m.joinPublic(guest(1), 's1b');
    expect(again.channelId).toBe(a.channelId);
    expect(again.racers.filter((r) => !r.isBot)).toHaveLength(1);
  });

  it('a racer who drops mid-race keeps the slot for 30 s, then DNFs', () => {
    const { m } = make();
    const s = m.joinPublic(guest(1), 's1');
    m.joinPublic(guest(2), 's2');
    vi.advanceTimersByTime(13000); // RACING
    m.disconnect('s1');
    const race = m.racesByChannel.get(s.channelId)!;
    expect(race.racer('g:mgr1')!.connected).toBe(false);
    vi.advanceTimersByTime(20000);
    const back = m.resync(guest(1), 's1b', s.channelId);
    expect(back.you).toBe('g:mgr1');
    expect(race.racer('g:mgr1')!.connected).toBe(true);
    expect(race.racer('g:mgr1')!.status).toBe('RACING');

    m.disconnect('s1b');
    vi.advanceTimersByTime(30100);
    expect(race.racer('g:mgr1')!.status).toBe('DNF');
    expect(() => m.resync(guest(1), 's1c', s.channelId)).toThrow('not in this race');
  });

  it('resync returns the committed position', () => {
    const { m } = make();
    const s = m.joinPublic(guest(1), 's1');
    vi.advanceTimersByTime(13000);
    vi.advanceTimersByTime(2000);
    m.progress(guest(1), { raceId: s.raceId, committed: 5, progressChars: 7 });
    m.disconnect('s1');
    const back = m.resync(guest(1), 's1b', s.channelId);
    expect(back.youCommitted).toBe(5);
  });

  it('a lobby disconnect removes the racer after 5 s', () => {
    const { m } = make();
    const s = m.joinPublic(guest(1), 's1');
    m.joinPublic(guest(2), 's2');
    m.disconnect('s1');
    const race = m.racesByChannel.get(s.channelId)!;
    expect(race.racer('g:mgr1')).toBeDefined();
    vi.advanceTimersByTime(5000);
    expect(race.racer('g:mgr1')).toBeUndefined();
  });

  it('deletes an empty public race and calls the persistence hook on finish', () => {
    const { m, onRaceFinished } = make();
    m.joinPublic(guest(1), 's1');
    m.leave(guest(1), 's1');
    expect(m.racesByChannel.size).toBe(0);

    const s = m.joinPublic(guest(2), 's2');
    vi.advanceTimersByTime(13000);
    m.finish(guest(2), { raceId: s.raceId, totalKeystrokes: 10, correctKeystrokes: 10 });
    expect(onRaceFinished).toHaveBeenCalledOnce();
    vi.advanceTimersByTime(60000);
    expect(m.racesByChannel.size).toBe(0);
  });
});

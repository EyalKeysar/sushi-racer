import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_RULES, type Identity, type RaceSnapshot } from '@sushi/shared';
import { prisma } from '../db';
import { PassageService } from '../passages/passageService';
import type { RaceRecord } from '../results/recorder';
import { seedPassages } from '../scripts/seedPassages';
import { saveRaceResults } from './persist';
import { RaceManager } from './RaceManager';

const guest = (n: number): Identity => ({
  kind: 'guest',
  id: `rules${n}`,
  displayName: `Guest ${n}`,
  sushi: 'tamago',
});

const FOG = { suddenDeath: false, fog: 'FOG', language: null } as const;

describe('table rules', () => {
  let passages: PassageService;
  beforeAll(async () => {
    await seedPassages(prisma);
    passages = new PassageService(prisma);
    await passages.loadAll();
  });
  beforeEach(() => vi.useFakeTimers({ now: 5_000_000 }));
  afterEach(() => vi.useRealTimers());

  /** a room with the host and one guest seated */
  function make() {
    const sent: Array<{ socketId: string; payload: unknown }> = [];
    const m = new RaceManager({
      emitter: { toSocket: (socketId, _event, payload) => sent.push({ socketId, payload }) },
      passages,
      timings: { countdownMs: 5000, lobbyFillMs: 8000 },
    });
    const { code } = m.rooms.create(guest(1));
    const room = m.rooms.byCode.get(code)!;
    m.rooms.join(guest(1), 's1', code);
    m.rooms.join(guest(2), 's2', code);
    const finishAll = () => {
      vi.advanceTimersByTime(5000);
      for (const r of room.humans) {
        m.finish(r.identity!, { raceId: room.raceId, totalKeystrokes: 5, correctKeystrokes: 5 });
      }
    };
    const lastState = (socketId: string) =>
      [...sent].reverse().find((s) => s.socketId === socketId)!.payload as RaceSnapshot;
    return { m, room, lastState, finishAll };
  }

  it('starts with the default rules', () => {
    const { room, lastState } = make();
    expect(room.rules).toEqual(DEFAULT_RULES);
    expect(room.rules).not.toBe(DEFAULT_RULES);
    expect(lastState('s2').rules).toEqual(DEFAULT_RULES);
  });

  it('lets the host change them in the lobby and tells everyone', () => {
    const { m, room, lastState } = make();
    m.rooms.setRules(guest(1), 's1', FOG);
    expect(room.rules).toEqual(FOG);
    expect(lastState('s2').rules).toEqual(FOG);
  });

  it('refuses a guest', () => {
    const { m, room } = make();
    expect(() => m.rooms.setRules(guest(2), 's2', FOG)).toThrow('Only the host');
    expect(room.rules).toEqual(DEFAULT_RULES);
  });

  it('refuses once the race has started, and in public races', () => {
    const { m, room } = make();
    m.rooms.start(guest(1), 's1');
    expect(() => m.rooms.setRules(guest(1), 's1', FOG)).toThrow('The race already started');
    expect(() => room.setRules(FOG)).toThrow('The race already started');
    m.joinPublic(guest(3), 's3');
    const publicRace = [...m.racesByChannel.values()].find((r) => r.mode === 'PUBLIC')!;
    expect(() => publicRace.setRules(FOG)).toThrow('The race already started');
  });

  it('keeps them on a rematch', () => {
    const { m, room, finishAll } = make();
    m.rooms.setRules(guest(1), 's1', FOG);
    m.rooms.start(guest(1), 's1');
    finishAll();
    m.rooms.rematch(guest(1), 's1');
    expect(room.status).toBe('WAITING');
    expect(room.rules).toEqual(FOG);
  });

  it('saves the rules, and fog makes the results unranked', async () => {
    const saved: RaceRecord[] = [];
    const recorder = {
      recordRace: async (r: RaceRecord) => void saved.push(r),
      onSaved: () => {},
    };
    const { m, room, finishAll } = make();
    m.rooms.start(guest(1), 's1');
    finishAll();
    await saveRaceResults(recorder, room);
    m.rooms.rematch(guest(1), 's1');
    m.rooms.setRules(guest(1), 's1', { suddenDeath: true, fog: 'MIST', language: null });
    m.rooms.start(guest(1), 's1');
    finishAll();
    await saveRaceResults(recorder, room);

    expect(saved.map((r) => r.results.map((x) => [x.rules, x.ranked]))).toEqual([
      [
        ['', true],
        ['', true],
      ],
      [
        ['SD,FOG:MIST', false],
        ['SD,FOG:MIST', false],
      ],
    ]);
  });
});

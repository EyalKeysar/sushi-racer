import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mulberry32, type Identity, type PassageDTO } from '@sushi/shared';
import { Raid } from '../coop/Raid';
import { GameTimers } from './gameTimers';
import { Race } from './Race';
import type { RaceEmitter } from './types';

beforeEach(() => {
  vi.useFakeTimers({ now: 1_000_000 });
  // the failures below are logged on purpose
  vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const PASSAGE: PassageDTO = {
  id: 'p',
  text: 'Fresh salmon rides the belt to the counter.',
  title: 'T',
  author: 'A',
  year: 2026,
  kind: 'prose',
  language: null,
};
const guest = (n: number): Identity => ({
  kind: 'guest',
  id: `g${n}`,
  displayName: `Guest ${n}`,
  sushi: 'tamago',
});

describe('GameTimers', () => {
  it('reports a thrown error and keeps running other timers', () => {
    const errors: unknown[] = [];
    const timers = new GameTimers((e) => errors.push(e));
    let ticks = 0;
    timers.later(10, () => {
      throw new Error('boom');
    });
    timers.every(5, () => ticks++);
    vi.advanceTimersByTime(20);
    expect(errors).toHaveLength(1);
    expect(ticks).toBe(4);
    expect(timers.size).toBe(1);
    timers.clear();
    expect(timers.size).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('cancels one timer', () => {
    const timers = new GameTimers(() => {});
    const fn = vi.fn();
    const h = timers.later(10, fn);
    timers.cancel(h);
    vi.advanceTimersByTime(20);
    expect(fn).not.toHaveBeenCalled();
    expect(timers.size).toBe(0);
  });
});

function race(onFinished: (r: Race) => void, throwing: boolean) {
  const emitter: RaceEmitter = { toSocket: () => {} };
  return new Race({
    mode: 'PUBLIC',
    passage: PASSAGE,
    timings: { countdownMs: 1000, lobbyFillMs: 1000 },
    emitter,
    rng: mulberry32(1),
    onFinished,
    hooks: throwing
      ? [
          {
            onBotProgress: () => {
              throw new Error('a bug in a rule');
            },
          },
        ]
      : [],
  });
}

describe('a race whose timer throws', () => {
  it('ends alone; another race keeps ticking', () => {
    const finished: Race[] = [];
    const broken = race((r) => finished.push(r), true);
    const healthy = race((r) => finished.push(r), false);
    broken.addHuman(guest(1), 's1');
    healthy.addHuman(guest(2), 's2');
    vi.advanceTimersByTime(2000 + 200); // fill, countdown, first ticks
    expect(broken.status).toBe('FINISHED');
    expect(finished).toContain(broken);
    expect(broken.pendingTimers).toBe(0);
    expect(healthy.status).toBe('RACING');
    vi.advanceTimersByTime(60_000);
    expect(healthy.racers.some((r) => r.isBot && r.status === 'FINISHED')).toBe(true);
    healthy.dispose();
  });

  it('closes a race that had not started', () => {
    const empty = vi.fn();
    const r = new Race({
      mode: 'PUBLIC',
      passage: PASSAGE,
      timings: { countdownMs: 1000, lobbyFillMs: 1000 },
      emitter: { toSocket: () => {} },
      rng: mulberry32(1),
      onEmpty: empty,
    });
    r.addHuman(guest(1), 's1');
    vi.spyOn(r, 'startCountdown').mockImplementation(() => {
      throw new Error('boom');
    });
    vi.advanceTimersByTime(1000);
    expect(empty).toHaveBeenCalledWith(r);
    expect(r.pendingTimers).toBe(0);
  });
});

describe('a raid whose timer throws', () => {
  it('stops the fight without a result and tells the table', () => {
    const sent: Array<{ event: string; payload: unknown }> = [];
    let broken = false;
    const ends = vi.fn();
    const raid = new Raid({
      code: 'ABC234',
      rng: mulberry32(1),
      onEnd: ends,
      emitter: {
        toSocket: (_s, event, payload) => {
          if (broken && event === 'raid:state') throw new Error('boom');
          sent.push({ event, payload });
        },
      },
    });
    raid.creatorId = 'g:g1';
    raid.join(guest(1), 's1', 40);
    raid.start('g:g1');
    raid.nextAttackAt = Number.MAX_SAFE_INTEGER;
    broken = true;
    raid.word('g:g1', 3); // health changed: the next tick broadcasts
    vi.advanceTimersByTime(1000);
    expect(raid.status).toBe('LOST');
    expect(ends).not.toHaveBeenCalled();
    expect(sent.some((m) => m.event === 'raid:error')).toBe(true);
    raid.dispose();
    expect(raid.pendingTimers).toBe(0);
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mulberry32, type Identity, type PassageDTO, type RaceSnapshot } from '@sushi/shared';
import { Race } from './Race';
import type { RaceEmitter } from './types';

const PASSAGE: PassageDTO = {
  id: 'p',
  text: 'Fresh salmon rides the belt to the counter.',
  title: 'T',
  author: 'A',
  year: 2026,
  kind: 'prose',
  language: null,
};
const L = PASSAGE.text.length;

function guest(n: number): Identity {
  return { kind: 'guest', id: `g${n}`, displayName: `Guest ${n}`, sushi: 'tamago' };
}

function setup(opts: { onFinished?: () => void; onEmpty?: () => void } = {}) {
  const sent: Array<{ socketId: string; event: string; payload: unknown }> = [];
  const emitter: RaceEmitter = {
    toSocket: (socketId, event, payload) => sent.push({ socketId, event, payload }),
  };
  const race = new Race({
    mode: 'PUBLIC',
    passage: PASSAGE,
    timings: { countdownMs: 5000, lobbyFillMs: 8000 },
    emitter,
    rng: mulberry32(1),
    ...opts,
  });
  const lastState = (socketId: string) =>
    [...sent].reverse().find((m) => m.socketId === socketId && m.event === 'race:state')
      ?.payload as RaceSnapshot | undefined;
  return { race, sent, lastState };
}

describe('Race (public)', () => {
  beforeEach(() => vi.useFakeTimers({ now: 1_000_000 }));
  afterEach(() => vi.useRealTimers());

  it('fills with bots to 3 and counts down after the fill timer', () => {
    const { race, lastState } = setup();
    race.addHuman(guest(1), 's1');
    expect(race.status).toBe('WAITING');
    vi.advanceTimersByTime(8000);
    expect(race.status).toBe('COUNTDOWN');
    expect(race.racers).toHaveLength(3);
    expect(race.racers.filter((r) => r.isBot)).toHaveLength(2);
    const snap = lastState('s1')!;
    expect(snap.goAt).toBe(1_000_000 + 8000 + 5000);
    expect(snap.you).toBe('g:g1');
  });

  it('starts the countdown immediately when 5 humans join', () => {
    const { race } = setup();
    for (let i = 1; i <= 5; i++) race.addHuman(guest(i), `s${i}`);
    expect(race.status).toBe('COUNTDOWN');
    expect(race.racers.every((r) => !r.isBot)).toBe(true);
  });

  it('goes RACING after the countdown and ticks progress', () => {
    const { race, sent } = setup();
    race.addHuman(guest(1), 's1');
    vi.advanceTimersByTime(8000 + 5000);
    expect(race.status).toBe('RACING');
    vi.advanceTimersByTime(2000);
    race.handleProgress('g:g1', { raceId: race.raceId, committed: 6, progressChars: 9 });
    vi.advanceTimersByTime(100);
    const tick = [...sent].reverse().find((m) => m.event === 'race:tick')!.payload as {
      racers: Array<{ racerId: string; progressChars: number }>;
    };
    expect(tick.racers.find((r) => r.racerId === 'g:g1')!.progressChars).toBe(9);
  });

  it('ignores malformed progress', () => {
    const { race } = setup();
    race.addHuman(guest(1), 's1');
    vi.advanceTimersByTime(13000);
    race.handleProgress('g:g1', { raceId: race.raceId, committed: 10, progressChars: 5 });
    race.handleProgress('g:g1', { raceId: race.raceId, committed: 0, progressChars: L });
    race.handleProgress('g:g1', { raceId: 'other', committed: 0, progressChars: 3 });
    expect(race.racer('g:g1')!.progressChars).toBe(0);
  });

  it('a finishing human gets place 1 and ends the race; unfinished bots DNF', () => {
    const onFinished = vi.fn();
    const { race } = setup({ onFinished });
    race.addHuman(guest(1), 's1');
    vi.advanceTimersByTime(13000);
    vi.advanceTimersByTime(4300); // 4.3 s after GO
    const res = race.handleFinish('g:g1', {
      raceId: race.raceId,
      totalKeystrokes: 45,
      correctKeystrokes: 43,
    });
    expect(res.place).toBe(1);
    expect(res.durationMs).toBe(4300);
    expect(res.wpm).toBe(120); // 43 chars / 5 / (4.3 s / 60)
    expect(res.accuracy).toBe(95.56);
    expect(race.status).toBe('FINISHED');
    expect(race.racers.filter((r) => r.isBot).every((r) => r.status === 'DNF')).toBe(true);
    expect(onFinished).toHaveBeenCalledOnce();
    expect(() =>
      race.handleFinish('g:g1', { raceId: race.raceId, totalKeystrokes: 1, correctKeystrokes: 1 }),
    ).toThrow('Not racing');
  });

  it('ends at the time limit with DNF', () => {
    const { race } = setup();
    race.addHuman(guest(1), 's1');
    vi.advanceTimersByTime(13000 + 60000);
    expect(race.status).toBe('FINISHED');
    expect(race.racer('g:g1')!.status).toBe('DNF');
  });

  it('bots finish with places when the human is slow', () => {
    const { race } = setup();
    race.addHuman(guest(1), 's1');
    vi.advanceTimersByTime(13000 + 30000);
    const bots = race.racers.filter((r) => r.isBot);
    expect(bots.every((b) => b.status === 'FINISHED' && b.place !== null)).toBe(true);
    expect(race.status).toBe('RACING');
  });

  it('leaving during RACING is a DNF and ends the race for a lone human', () => {
    const { race } = setup();
    race.addHuman(guest(1), 's1');
    vi.advanceTimersByTime(13000);
    race.leave('g:g1');
    expect(race.racer('g:g1')!.status).toBe('DNF');
    expect(race.status).toBe('FINISHED');
  });

  it('the last human leaving while WAITING calls onEmpty', () => {
    const onEmpty = vi.fn();
    const { race } = setup({ onEmpty });
    race.addHuman(guest(1), 's1');
    race.leave('g:g1');
    expect(onEmpty).toHaveBeenCalledOnce();
    vi.advanceTimersByTime(20000);
    expect(race.status).toBe('WAITING'); // timers disposed
  });
});

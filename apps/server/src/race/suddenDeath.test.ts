import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  mulberry32,
  SUDDEN_DEATH_BOT_FAIL_MAX,
  SUDDEN_DEATH_BOT_FAIL_MIN,
  type EliminatePayload,
  type Identity,
  type PassageDTO,
  type RaceTickDTO,
  type Rng,
} from '@sushi/shared';
import { Race } from './Race';

const PASSAGE: PassageDTO = {
  id: 'p',
  text: 'Fresh salmon rides the belt to the counter. The chef is waiting there.',
  title: 'T',
  author: 'A',
  year: 2026,
  kind: 'prose',
  language: null,
};
const L = PASSAGE.text.length;
const SD = { suddenDeath: true, fog: null, language: null };

const guest = (n: number): Identity => ({
  kind: 'guest',
  id: `sd${n}`,
  displayName: `Guest ${n}`,
  sushi: 'tamago',
});

function setup(rng: Rng = mulberry32(1)) {
  const toSocket = vi.fn();
  const race = new Race({
    mode: 'PRIVATE',
    passage: PASSAGE,
    timings: { countdownMs: 1000, lobbyFillMs: 8000 },
    emitter: { toSocket },
    rng,
  });
  race.addHuman(guest(1), 's1');
  race.addHuman(guest(2), 's2');
  const report = (over: Partial<EliminatePayload> = {}): EliminatePayload => ({
    raceId: race.raceId,
    progressChars: 10,
    totalKeystrokes: 11,
    correctKeystrokes: 10,
    ...over,
  });
  const go = () => {
    race.startCountdown();
    vi.advanceTimersByTime(1000);
  };
  return { race, report, go, toSocket };
}

describe('Sudden Death', () => {
  beforeEach(() => vi.useFakeTimers({ now: 2_000_000 }));
  afterEach(() => vi.useRealTimers());

  it('knocks out only the racer who reports a mistake', () => {
    const { race, report, go } = setup();
    race.setRules(SD);
    go();
    vi.advanceTimersByTime(6000);
    race.handleEliminate('g:sd1', report());
    expect(race.racer('g:sd1')).toMatchObject({
      status: 'DNF',
      eliminated: true,
      progressChars: 10,
      accuracy: 90.91,
      wpm: 20, // 10 chars in 6 s
    });
    expect(race.racer('g:sd2')).toMatchObject({ status: 'RACING', eliminated: false });
    expect(race.status).toBe('RACING');
    expect(race.snapshot('g:sd2').racers[0]!.eliminated).toBe(true);
  });

  it('never lets the reported position reach the end', () => {
    const { race, report, go } = setup();
    race.setRules(SD);
    go();
    race.handleEliminate('g:sd1', report({ progressChars: 9999 }));
    expect(race.racer('g:sd1')!.progressChars).toBe(L - 1);
  });

  it('ends the race once every human is out', () => {
    const { race, report, go } = setup();
    race.setRules(SD);
    go();
    race.handleEliminate('g:sd1', report());
    race.handleEliminate('g:sd2', report());
    expect(race.status).toBe('FINISHED');
    expect(race.racers.every((r) => r.eliminated && r.status === 'DNF')).toBe(true);
  });

  it('refuses when the rule is off, in the wrong state, or for another round', () => {
    const plain = setup();
    plain.go();
    expect(() => plain.race.handleEliminate('g:sd1', plain.report())).toThrow('Not racing');

    const { race, report, go } = setup();
    race.setRules(SD);
    expect(() => race.handleEliminate('g:sd1', report())).toThrow('Not racing'); // lobby
    go();
    expect(() => race.handleEliminate('g:sd1', report({ raceId: 'old' }))).toThrow('Not racing');
    expect(() => race.handleEliminate('g:nobody', report())).toThrow('Not racing');
    race.handleEliminate('g:sd1', report());
    expect(() => race.handleEliminate('g:sd1', report())).toThrow('Not racing'); // already out
  });

  it('makes some bots slip between 15% and 95% of the passage, with the seeded rng', () => {
    const { race, go } = setup(mulberry32(7));
    race.setRules(SD);
    for (let i = 0; i < 8; i++) race.addBot(60);
    go();
    const bots = race.racers.filter((r) => r.isBot);
    const slipping = bots.filter((r) => r.failAtChars !== null);
    expect(slipping.length).toBeGreaterThan(0);
    expect(slipping.length).toBeLessThan(bots.length);
    for (const b of slipping) {
      expect(b.failAtChars!).toBeGreaterThanOrEqual(Math.floor(L * SUDDEN_DEATH_BOT_FAIL_MIN));
      expect(b.failAtChars!).toBeLessThanOrEqual(L * SUDDEN_DEATH_BOT_FAIL_MAX);
    }
    vi.advanceTimersByTime(60_000);
    for (const b of slipping) {
      expect(b).toMatchObject({ status: 'DNF', eliminated: true, progressChars: b.failAtChars });
    }
    for (const b of bots.filter((r) => r.failAtChars === null)) {
      expect(b).toMatchObject({ status: 'FINISHED', eliminated: false });
    }
  });

  it('sends the knock-out in ticks and clears it on a rematch', () => {
    const { race, report, go, toSocket } = setup(mulberry32(7));
    race.setRules(SD);
    for (let i = 0; i < 4; i++) race.addBot(60);
    go();
    race.handleEliminate('g:sd1', report());
    vi.advanceTimersByTime(100);
    const tick = toSocket.mock.calls.filter((c) => c[1] === 'race:tick').at(-1)![2] as RaceTickDTO;
    expect(tick.racers.find((r) => r.racerId === 'g:sd1')!.eliminated).toBe(true);
    race.handleEliminate('g:sd2', report());
    race.rematch(PASSAGE);
    expect(race.racers.every((r) => !r.eliminated && r.failAtChars === null)).toBe(true);
  });

  it('leaves bots alone when the rule is off', () => {
    const { race, go } = setup(mulberry32(7));
    for (let i = 0; i < 8; i++) race.addBot(60);
    go();
    expect(race.racers.every((r) => r.failAtChars === null)).toBe(true);
  });
});

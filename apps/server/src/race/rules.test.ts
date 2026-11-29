import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mulberry32, type Identity, type PassageDTO } from '@sushi/shared';
import { Race } from './Race';
import type { RaceRule } from './rules';

const PASSAGE: PassageDTO = {
  id: 'p',
  text: 'Fresh salmon rides the belt to the counter.',
  title: 'T',
  author: 'A',
  year: 2026,
  kind: 'prose',
  language: null,
};

const HUMAN: Identity = { kind: 'guest', id: 'g1', displayName: 'Guest 1', sushi: 'tamago' };

/** A private race with one human and one bot. */
function setup(hooks?: RaceRule[]) {
  const toSocket = vi.fn();
  const race = new Race({
    mode: 'PRIVATE',
    passage: PASSAGE,
    timings: { countdownMs: 1000, lobbyFillMs: 8000 },
    emitter: { toSocket },
    rng: mulberry32(1),
    hooks,
  });
  race.addHuman(HUMAN, 's1');
  const bot = race.addBot(60);
  const finishHuman = () =>
    race.handleFinish('g:g1', { raceId: race.raceId, totalKeystrokes: 43, correctKeystrokes: 43 });
  return { race, bot, toSocket, finishHuman };
}

describe('race rules', () => {
  beforeEach(() => vi.useFakeTimers({ now: 1_000_000 }));
  afterEach(() => vi.useRealTimers());

  it('has no hooks unless the mode gives some', () => {
    expect(setup().race.hooks).toEqual([]);
  });

  it('calls onGo once, after every racer is racing', () => {
    const seen: string[][] = [];
    const { race } = setup([{ onGo: (r) => seen.push(r.racers.map((x) => x.status)) }]);
    race.startCountdown();
    expect(seen).toEqual([]);
    vi.advanceTimersByTime(1000);
    expect(seen).toEqual([['RACING', 'RACING']]);
  });

  it('calls onBotProgress for bots only, after the bot has moved', () => {
    const calls: Array<{ id: string; progress: number }> = [];
    const { race, bot } = setup([
      {
        onBotProgress: (_race, r) => {
          calls.push({ id: r.racerId, progress: r.progressChars });
          return false;
        },
      },
    ]);
    race.startCountdown();
    vi.advanceTimersByTime(1000 + 3000);
    expect(new Set(calls.map((c) => c.id))).toEqual(new Set([bot.racerId]));
    expect(calls.at(-1)!.progress).toBeGreaterThan(0);
  });

  it('lets onBotProgress stop a bot from finishing', () => {
    const { race, bot } = setup([{ onBotProgress: () => true }]);
    race.startCountdown();
    vi.advanceTimersByTime(1000 + 30_000); // long after a 60 WPM bot would be done
    expect(bot.progressChars).toBe(PASSAGE.text.length);
    expect(bot.status).toBe('RACING');
    expect(bot.place).toBeNull();
  });

  it('lets a rule end a bot early, and sends the change', () => {
    const { race, bot, toSocket } = setup([
      {
        onBotProgress: (r, racer) => {
          if (racer.progressChars < 5) return false;
          r.dnf(racer);
          return true;
        },
      },
    ]);
    race.startCountdown();
    vi.advanceTimersByTime(1000);
    toSocket.mockClear();
    vi.advanceTimersByTime(10_000);
    expect(bot.status).toBe('DNF');
    expect(toSocket.mock.calls.filter((c) => c[1] === 'race:state')).toHaveLength(1);
  });

  it('calls onRoundReset for each racer on a rematch', () => {
    const reset = vi.fn();
    const { race, finishHuman } = setup([{ onRoundReset: reset }]);
    race.startCountdown();
    vi.advanceTimersByTime(1000 + 500);
    finishHuman();
    expect(reset).not.toHaveBeenCalled();
    race.rematch(PASSAGE);
    expect(reset.mock.calls.map((c) => c[1].racerId)).toEqual(race.racers.map((r) => r.racerId));
    expect(reset.mock.calls[0]![1].status).toBe('WAITING');
  });

  it('can have its hooks replaced', () => {
    const onGo = vi.fn();
    const { race } = setup();
    race.hooks = [{ onGo }];
    race.startCountdown();
    vi.advanceTimersByTime(1000);
    expect(onGo).toHaveBeenCalledWith(race);
  });
});

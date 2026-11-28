import { describe, expect, it } from 'vitest';
import { mulberry32, wpm } from '@sushi/shared';
import { Bot, botTargetWpm } from './Bot';

const TEXT =
  'It is a truth universally acknowledged, that a single man in possession of a good fortune, must be in want of a wife.';

describe('Bot', () => {
  it('progresses monotonically from 0 to the full text', () => {
    const bot = new Bot(TEXT, 60, mulberry32(1));
    expect(bot.progressAt(0)).toBe(0);
    expect(bot.progressAt(bot.finishMs)).toBe(TEXT.length);
    let prev = 0;
    for (let t = 0; t <= bot.finishMs + 500; t += 37) {
      const p = bot.progressAt(t);
      expect(p).toBeGreaterThanOrEqual(prev);
      prev = p;
    }
  });

  it('types at roughly its target speed on average', () => {
    let total = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const bot = new Bot(TEXT, 60, mulberry32(seed));
      total += wpm(TEXT.length, bot.finishMs);
    }
    const mean = total / 200;
    expect(mean).toBeGreaterThan(50);
    expect(mean).toBeLessThan(62);
  });
});

describe('botTargetWpm', () => {
  it('stays within ±25 % / +15 % of the base and the global clamp', () => {
    const rng = mulberry32(9);
    for (let i = 0; i < 500; i++) {
      const v = botTargetWpm(40, rng);
      expect(v).toBeGreaterThanOrEqual(30);
      expect(v).toBeLessThanOrEqual(46);
    }
    for (let i = 0; i < 50; i++) {
      expect(botTargetWpm(5, rng)).toBe(20);
      expect(botTargetWpm(500, rng)).toBe(130);
    }
  });
});

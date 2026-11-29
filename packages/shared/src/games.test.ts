import { describe, expect, it } from 'vitest';
import { GAME_KINDS, parseGameResult, type GameMeta } from './games';

const META: GameMeta = {
  ENDLESS: { chars: 300 },
  SUDDEN_DEATH: {},
  SENSEI: { items: ['th', 'qu'] },
  BOSS: { hearts: 2, items: ['th'] },
  DEFENSE: { served: 12, flawless: false },
  RAID: { damage: 90, saves: 1, revives: 0, downed: false, teamDowned: false },
  RUN: { act: 1, floor: 4, seed: 4294967295 },
};

const result = (game: string, meta: unknown, over: object = {}) => ({
  game,
  score: 5,
  durationMs: 1000,
  meta,
  ...over,
});

describe('parseGameResult', () => {
  it('accepts every game with its own meta', () => {
    expect(GAME_KINDS).toHaveLength(7);
    for (const game of GAME_KINDS) expect(parseGameResult(result(game, META[game]))).toBe(true);
  });

  it('rejects missing, extra or mistyped meta fields', () => {
    expect(parseGameResult(result('ENDLESS', {}))).toBe(false);
    expect(parseGameResult(result('ENDLESS', { chars: '3' }))).toBe(false);
    expect(parseGameResult(result('ENDLESS', { chars: -1 }))).toBe(false);
    expect(parseGameResult(result('SUDDEN_DEATH', { chars: 1 }))).toBe(false);
    expect(parseGameResult(result('SENSEI', { items: [1] }))).toBe(false);
    expect(parseGameResult(result('SENSEI', { items: ['x'.repeat(101)] }))).toBe(false);
    expect(parseGameResult(result('DEFENSE', { served: 1 }))).toBe(false);
    expect(parseGameResult(result('ENDLESS', null))).toBe(false);
    expect(parseGameResult(result('ENDLESS', [1]))).toBe(false);
  });

  it('rejects unknown games and bad numbers', () => {
    expect(parseGameResult(result('CHESS', {}))).toBe(false);
    expect(parseGameResult(result('toString', {}))).toBe(false);
    const bad = [{ score: -1 }, { score: 1.5 }, { score: 1e9 + 1 }, { durationMs: 1e8 + 1 }];
    for (const over of bad) {
      expect(parseGameResult(result('SUDDEN_DEATH', {}, over))).toBe(false);
    }
    expect(parseGameResult(null)).toBe(false);
    expect(parseGameResult('x')).toBe(false);
  });
});

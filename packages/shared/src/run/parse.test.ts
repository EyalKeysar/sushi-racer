import { describe, expect, it } from 'vitest';
import { dailyRunSeed } from '../daily';
import { parseRunState, RUN_MAX_BYTES } from './parse';
import { createRun, reachable, reduceRun } from './reducer';
import type { RunState } from './types';

/** a run some way in, passing through several screens */
function played(seed: number, moves: number): RunState[] {
  let s = createRun(seed, 60);
  const seen = [s];
  for (let i = 0; i < moves && s.status === 'ACTIVE'; i++) {
    if (s.phase === 'MAP') s = reduceRun(s, { type: 'choose-node', node: reachable(s)[0]! });
    else if (s.phase === 'ENCOUNTER') {
      s = reduceRun(s, { type: 'apply-result', won: true, mistakes: 1 });
    } else if (s.phase === 'REWARD') s = reduceRun(s, { type: 'pick-relic', id: s.offer[0]! });
    else if (s.phase === 'TEA') s = reduceRun(s, { type: 'rest' });
    else if (s.phase === 'SHOP') s = reduceRun(s, { type: 'leave-shop' });
    else s = reduceRun(s, { type: 'mystery-choice', choice: 0 });
    seen.push(s);
  }
  return seen;
}

describe('parseRunState', () => {
  it('reads every state a run goes through', () => {
    for (let seed = 0; seed < 20; seed++) {
      for (const state of played(seed, 80)) {
        const text = JSON.stringify(state);
        expect(text.length).toBeLessThan(RUN_MAX_BYTES);
        expect(parseRunState(JSON.parse(text))).toEqual(state);
      }
    }
  });

  it('drops fields it does not know', () => {
    const run = { ...createRun(1, 40), extra: 'x' };
    expect(parseRunState(run)).not.toHaveProperty('extra');
  });

  it.each([
    ['nothing', null],
    ['text', 'run'],
    ['another version', { version: 2 }],
    ['no map', { map: [] }],
    ['an odd node', { map: [[['CHEAT']]] }],
    ['act 4', { act: 4 }],
    ['floor 0', { floor: 0 }],
    ['a node that is not there', { node: 7 }],
    ['an unknown phase', { phase: 'CHEAT' }],
    ['negative coins', { coins: -1 }],
    ['half a freshness', { freshness: 0.5 }],
    ['an unknown relic', { relics: ['infinite-life'] }],
    ['a relic twice', { relics: ['lucky-cat', 'lucky-cat'] }],
    ['a long boss item', { bossItems: ['abcdef'] }],
    ['an odd shop', { shop: { relic: 'x' } }],
    ['a shop phase without a shop', { phase: 'SHOP' }],
    ['over but still active', { phase: 'OVER' }],
    ['a broken path', { path: [{}] }],
    ['an endless path', { path: Array(500).fill({ act: 1, floor: 1, node: 0, kind: 'RACE' }) }],
  ])('refuses %s', (_, change) => {
    const base = createRun(1, 40);
    const value =
      typeof change === 'object' && change !== null && !('version' in change)
        ? { ...base, ...change }
        : change;
    expect(parseRunState(value)).toBeNull();
  });
});

describe('dailyRunSeed', () => {
  it('is the same for everyone on a day', () => {
    expect(dailyRunSeed('2026-12-01')).toBe(dailyRunSeed('2026-12-01'));
    expect(dailyRunSeed('2026-12-01')).not.toBe(dailyRunSeed('2026-12-02'));
    expect(Number.isInteger(dailyRunSeed('2026-12-01'))).toBe(true);
  });
});

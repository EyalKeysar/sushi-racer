import { describe, expect, it } from 'vitest';
import { encounterFor, fogLevel, fogLimitMs, goalWpm } from './encounter';
import { MYSTERIES } from './events';
import { neighbours } from './map';
import { createRun, reachable, reduceRun } from './reducer';
import { maxFreshness, RELICS } from './relics';
import { canBuy, shopPrice } from './shop';
import {
  MYSTERY_IDS,
  RELIC_IDS,
  type NodeKind,
  type RelicId,
  type RunAction,
  type RunState,
} from './types';

const act = (s: RunState, ...actions: RunAction[]) => actions.reduce(reduceRun, s);
const WIN: RunAction = { type: 'apply-result', won: true, mistakes: 0 };
const LOSS: RunAction = { type: 'apply-result', won: false, mistakes: 3 };

/** a run about to enter a node of this kind, carrying these relics */
function at(kind: NodeKind, relics: RelicId[] = [], over: Partial<RunState> = {}): RunState {
  const s = createRun(1, 60);
  const map = s.map.map((a) => a.map((f) => f.map(() => kind)));
  return { ...s, map, relics, ...over };
}
const enter = (kind: NodeKind, relics: RelicId[] = [], over: Partial<RunState> = {}) =>
  act(at(kind, relics, over), { type: 'choose-node', node: 0 });

describe('the map', () => {
  it('is connected and shaped right for 200 seeds', () => {
    for (let seed = 0; seed < 200; seed++) {
      const { map } = createRun(seed, 40);
      expect(map).toHaveLength(3);
      for (const floors of map) {
        expect(floors).toHaveLength(7);
        expect(floors[0]!.every((k) => k === 'RACE')).toBe(true);
        expect(floors[5]!.every((k) => k === 'TEA')).toBe(true);
        expect(floors[6]).toEqual(['BOSS']);
        for (let f = 0; f < 6; f++) {
          expect([2, 3]).toContain(floors[f]!.length);
          // every node leads somewhere, and every node above can be reached
          const reached = new Set<number>();
          floors[f]!.forEach((_, i) => {
            const next = neighbours(floors[f + 1]!, i);
            expect(next.length).toBeGreaterThan(0);
            next.forEach((n) => reached.add(n));
          });
          expect(reached.size).toBe(floors[f + 1]!.length);
          if (f > 0 && f < 5) {
            for (const kind of floors[f]!) {
              expect(['TEA', 'BOSS']).not.toContain(kind);
            }
          }
        }
      }
    }
  });

  it('is the same for the same seed', () => {
    expect(createRun(9, 40).map).toEqual(createRun(9, 90).map);
    expect(createRun(9, 40).map).not.toEqual(createRun(10, 40).map);
  });

  it('only lets you step to a neighbour', () => {
    const s = { ...createRun(3, 40), floor: 2, from: 0 };
    expect(reachable(s).every((i) => i <= 1)).toBe(true);
    expect(reduceRun(s, { type: 'choose-node', node: 2 })).toBe(s);
    expect(reduceRun(s, WIN)).toBe(s);
  });
});

describe('encounters', () => {
  it('asks more in later acts and of elites and bosses', () => {
    const base = { rating: 100, relics: [] as RelicId[] };
    expect(goalWpm({ ...base, act: 1 }, 'RACE')).toBeCloseTo(85);
    expect(goalWpm({ ...base, act: 2 }, 'ELITE')).toBeCloseTo(100);
    expect(goalWpm({ ...base, act: 3 }, 'BOSS')).toBeCloseTo(110);
    expect(goalWpm({ rating: 1, act: 1, relics: [] }, 'RACE')).toBeCloseTo(15 * 0.85);
    expect(createRun(1, 999).rating).toBe(150);
    expect(fogLimitMs(250, 50)).toBeCloseTo(78_000);
  });

  it('describes each node', () => {
    expect(encounterFor(enter('RACE'))).toMatchObject({ kind: 'RACE', forgive: false });
    expect(encounterFor(enter('FOG', [], { act: 3 }))).toMatchObject({ fog: 'WHITEOUT' });
    expect(encounterFor(enter('ELITE', [], { act: 3 }))).toMatchObject({ fog: 'MIST' });
    expect(encounterFor(enter('DEFENSE', [], { act: 2 }))).toMatchObject({
      firstWave: 3,
      waves: 3,
      heartsNeeded: 5,
      extraHearts: 0,
    });
    const early = encounterFor(enter('BOSS'));
    expect(early?.kind === 'BOSS' && early.items).toHaveLength(2);
    expect(early?.kind === 'BOSS' && new Set(early.items).size).toBe(2);
    expect(encounterFor(enter('BOSS', [], { act: 3 }))).toMatchObject({ items: null });
    expect(encounterFor(createRun(1, 40))).toBeNull();
  });
});

describe('results', () => {
  it('costs freshness for mistakes and losses, and pays for wins', () => {
    expect(act(enter('RACE'), { type: 'apply-result', won: true, mistakes: 4 })).toMatchObject({
      freshness: 96,
      coins: 20,
      floor: 2,
      from: 0,
      phase: 'MAP',
    });
    expect(act(enter('RACE'), { type: 'apply-result', won: true, mistakes: 99 }).freshness).toBe(
      90,
    );
    expect(act(enter('RACE'), LOSS)).toMatchObject({ freshness: 75, floor: 2, coins: 0 });
    expect(act(enter('ELITE'), LOSS).freshness).toBe(65);
  });

  it('offers three relics after an elite or a boss, none of them curses', () => {
    const s = act(enter('ELITE'), WIN);
    expect(s).toMatchObject({ phase: 'REWARD', coins: 40 });
    expect(s.offer).toHaveLength(3);
    expect(s.offer.every((id) => !RELICS[id].curse)).toBe(true);
    expect(reduceRun(s, { type: 'pick-relic', id: 'heavy-plate' })).toBe(s);
    expect(act(s, { type: 'pick-relic', id: s.offer[1]! }).relics).toEqual([s.offer[1]]);
    expect(act(s, { type: 'pick-relic', id: null })).toMatchObject({ relics: [], floor: 2 });
  });

  it('lets a lost boss be tried again, and moves to the next act when beaten', () => {
    const s = enter('BOSS', [], { floor: 7 });
    const again = act(s, LOSS);
    expect(again).toMatchObject({ freshness: 60, floor: 7, act: 1, phase: 'MAP' });
    expect(reachable(again)).toContain(0);
    const beaten = act(s, WIN, { type: 'pick-relic', id: null });
    expect(beaten).toMatchObject({ act: 2, floor: 1, from: null, coins: 60 });
  });

  it('ends at no freshness, at the last boss, or when given up', () => {
    expect(act(enter('RACE', [], { freshness: 20 }), LOSS)).toMatchObject({
      status: 'LOST',
      phase: 'OVER',
      freshness: 0,
    });
    const tired = enter('RACE', [], { freshness: 3 });
    expect(act(tired, { type: 'apply-result', won: true, mistakes: 5 }).status).toBe('LOST');
    const final = act(enter('BOSS', [], { act: 3, floor: 7 }), WIN);
    expect(final).toMatchObject({ status: 'WON', phase: 'OVER' });
    expect(reduceRun(final, { type: 'abandon' })).toBe(final);
    expect(act(createRun(1, 40), { type: 'abandon' }).status).toBe('LOST');
  });
});

describe('relics', () => {
  it('has all sixteen, four of them curses', () => {
    expect(Object.keys(RELICS)).toEqual([...RELIC_IDS]);
    expect(RELIC_IDS.filter((id) => RELICS[id].curse)).toHaveLength(4);
  });

  const mistakes = (n: number): RunAction => ({ type: 'apply-result', won: true, mistakes: n });

  it('golden chopsticks forgive one mistake', () => {
    expect(encounterFor(enter('SUDDEN', ['golden-chopsticks']))?.forgive).toBe(true);
    expect(act(enter('RACE', ['golden-chopsticks']), mistakes(3)).freshness).toBe(98);
  });

  it('bamboo mat heals a clean win', () => {
    const s = enter('RACE', ['bamboo-mat'], { freshness: 50 });
    expect(act(s, WIN).freshness).toBe(58);
    expect(act(s, mistakes(1)).freshness).toBe(49);
    const both = enter('RACE', ['bamboo-mat', 'golden-chopsticks'], { freshness: 50 });
    expect(act(both, mistakes(1)).freshness).toBe(58);
  });

  it('rice cooker and heavy plate change how fresh you can be', () => {
    expect(maxFreshness(['rice-cooker'])).toBe(125);
    expect(maxFreshness(['heavy-plate'])).toBe(80);
    const s = act(enter('ELITE', [], { freshness: 90 }), WIN);
    const cooked = act(
      { ...s, offer: ['rice-cooker'] },
      {
        type: 'pick-relic',
        id: 'rice-cooker',
      },
    );
    expect(cooked.freshness).toBe(115);
    const boxed = MYSTERIES.box.choices[0].apply(
      { ...createRun(1, 40), relics: ['cursed-wasabi', 'leaky-bottle', 'loud-neighbour'] },
      { next: () => 0, uniform: () => 0, int: () => 0, pick: (a) => a[0]! },
    );
    expect(boxed.relics).toContain('heavy-plate');
    expect(boxed.freshness).toBe(80);
  });

  it('coins, knife, charm, root, stone and wok', () => {
    expect(act(enter('RACE', ['lucky-cat']), WIN).coins).toBe(30);
    expect(act(enter('RACE', ['cursed-wasabi']), WIN).coins).toBe(40);
    expect(act(enter('RACE', ['lucky-cat', 'cursed-wasabi']), WIN).coins).toBe(60);
    expect(encounterFor(enter('BOSS', ['sharp-knife', 'shield-charm']))).toMatchObject({
      hpMult: 0.85,
      shieldMult: 1.3,
    });
    expect(encounterFor(enter('DEFENSE', ['ginger-root']))).toMatchObject({ extraHearts: 4 });
    const plain = goalWpm(at('RACE'), 'RACE');
    expect(goalWpm(at('RACE', ['calm-stone']), 'RACE')).toBeCloseTo(plain * 0.95);
    expect(goalWpm(at('RACE', ['cursed-wasabi']), 'RACE')).toBeCloseTo(plain * 1.08);
    expect(act(enter('RACE', ['iron-wok']), LOSS).freshness).toBe(80);
    expect(act(enter('BOSS', ['iron-wok']), LOSS).freshness).toBe(68);
  });

  it('green tea heals more at a break', () => {
    const rest = (relics: RelicId[]) =>
      act(enter('TEA', relics, { freshness: 20 }), { type: 'rest' }).freshness;
    expect(rest([])).toBe(50);
    expect(rest(['green-tea'])).toBe(70);
    expect(act(enter('TEA'), { type: 'rest' }).freshness).toBe(100);
  });

  it('fog lamp and loud neighbour move the fog', () => {
    expect(fogLevel(1, ['fog-lamp'])).toBe('MIST');
    expect(fogLevel(0, ['fog-lamp'])).toBe('MIST');
    expect(fogLevel(0, ['loud-neighbour'])).toBe('FOG');
    expect(fogLevel(2, ['loud-neighbour'])).toBe('WHITEOUT');
    expect(fogLevel(2, ['loud-neighbour', 'fog-lamp'])).toBe('WHITEOUT');
  });

  it('a leaky bottle costs freshness at every door', () => {
    expect(enter('RACE', ['leaky-bottle']).freshness).toBe(97);
    expect(enter('RACE', ['leaky-bottle'], { freshness: 3 })).toMatchObject({ status: 'LOST' });
  });
});

describe('the shop', () => {
  const shopping = (relics: RelicId[] = [], over: Partial<RunState> = {}) =>
    enter('SHOP', relics, { coins: 500, freshness: 40, ...over });

  it('sells a relic, a meal and a cleansing, once each', () => {
    const s = shopping(['heavy-plate']);
    const offered = s.shop!.relic!;
    expect(RELICS[offered].curse).toBe(false);
    const bought = act(
      s,
      { type: 'buy', item: 'relic' },
      { type: 'buy', item: 'heal' },
      { type: 'buy', item: 'cleanse' },
    );
    expect(bought.coins).toBe(500 - 60 - 30 - 40);
    expect(bought.relics).toEqual([offered]);
    for (const item of ['relic', 'heal', 'cleanse'] as const) {
      expect(canBuy(bought, item)).toBe(false);
      expect(reduceRun(bought, { type: 'buy', item })).toBe(bought);
    }
    expect(act(bought, { type: 'leave-shop' })).toMatchObject({ phase: 'MAP', shop: null });
  });

  it('refuses what you cannot pay for or do not need', () => {
    expect(canBuy(shopping([], { coins: 29 }), 'heal')).toBe(false);
    expect(canBuy(shopping([], { freshness: 100 }), 'heal')).toBe(false);
    expect(canBuy(shopping(), 'cleanse')).toBe(false);
    expect(canBuy(shopping(['heavy-plate']), 'cleanse', 'leaky-bottle')).toBe(false);
  });

  it('is cheaper with coupons', () => {
    expect(shopPrice('relic', ['coupon-book'])).toBe(45);
    expect(shopPrice('heal', ['coupon-book'])).toBe(23);
  });
});

describe('mysteries', () => {
  const meet = (id: (typeof MYSTERY_IDS)[number], over: Partial<RunState> = {}) => ({
    ...enter('MYSTERY', [], over),
    mystery: id,
  });
  const choose = (s: RunState, choice: 0 | 1) => reduceRun(s, { type: 'mystery-choice', choice });

  it('meets one of four', () => {
    const seen = new Set(
      Array.from(
        { length: 60 },
        (_, seed) => act(at('MYSTERY', [], { seed }), { type: 'choose-node', node: 0 }).mystery,
      ),
    );
    expect([...seen].sort()).toEqual([...MYSTERY_IDS].sort());
  });

  it('does what each choice says', () => {
    const opened = choose(meet('box'), 0);
    expect(opened.coins).toBeGreaterThanOrEqual(80);
    expect(opened.relics.filter((id) => RELICS[id].curse)).toHaveLength(1);
    expect(choose(meet('box'), 1)).toMatchObject({ coins: 0, relics: [], floor: 2 });
    const trained = choose(meet('chef'), 0);
    expect(trained.relics).toHaveLength(1);
    expect(trained.freshness).toBeGreaterThanOrEqual(85);
    expect(choose(meet('chef'), 1).coins).toBe(20);
    expect(choose(meet('sauce', { coins: 30, freshness: 50 }), 0)).toMatchObject({
      coins: 5,
      freshness: 70,
    });
    const broke = meet('sauce');
    expect(choose(broke, 0)).toBe(broke);
    expect(choose(broke, 1).freshness).toBe(90);
    const rolls = Array.from({ length: 20 }, (_, draws) =>
      choose({ ...meet('fortune'), draws }, 0),
    );
    expect(rolls.some((r) => r.coins === 60)).toBe(true);
    expect(rolls.some((r) => r.freshness === 80)).toBe(true);
    expect(choose(meet('fortune', { freshness: 50 }), 1).freshness).toBe(60);
    expect(choose(meet('chef', { freshness: 10 }), 0).status).toBe('LOST');
  });
});

describe('a whole run', () => {
  /** plays to the end, answering every node the same way */
  function play(seed: number, won: boolean) {
    let s = createRun(seed, 60);
    for (let moves = 0; s.status === 'ACTIVE'; moves++) {
      if (moves > 500) throw new Error('the run never ended');
      if (s.phase === 'MAP') s = act(s, { type: 'choose-node', node: reachable(s)[0]! });
      else if (s.phase === 'ENCOUNTER') s = act(s, { type: 'apply-result', won, mistakes: 0 });
      else if (s.phase === 'REWARD') s = act(s, { type: 'pick-relic', id: s.offer[0]! });
      else if (s.phase === 'TEA') s = act(s, { type: 'rest' });
      else if (s.phase === 'SHOP') s = act(s, { type: 'leave-shop' });
      else s = act(s, { type: 'mystery-choice', choice: 1 });
    }
    return s;
  }

  it('can be won, passing all 21 floors', () => {
    const s = play(4, true);
    expect(s.status).toBe('WON');
    expect(s.path).toHaveLength(21);
    expect(s.relics.length).toBeGreaterThanOrEqual(2);
  });

  it('can be lost', () => {
    const s = play(4, false);
    expect(s.status).toBe('LOST');
    expect(s.freshness).toBe(0);
  });

  it('plays the same from the same seed', () => {
    expect(play(8, true)).toEqual(play(8, true));
  });
});

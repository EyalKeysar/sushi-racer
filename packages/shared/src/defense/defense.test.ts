import { describe, expect, it } from 'vitest';
import { buildTower, createDefense, serveWord, startWave, stepDefense } from './reducer';
import { towerRange } from './towers';
import {
  CUSTOMERS,
  DEFENSE_SPOTS,
  TOWERS,
  type Customer,
  type CustomerKind,
  type DefenseState,
  type Tower,
} from './types';
import { crossingMs, previewWave, spawnIntervalMs, waveSize } from './waves';

const customer = (id: string, kind: CustomerKind, position: number, word = id): Customer => ({
  id,
  kind,
  word,
  hp: CUSTOMERS[kind].hp,
  maxHp: CUSTOMERS[kind].hp,
  position,
});

/** a wave in progress with exactly these customers and towers, and nobody else coming */
function scene(customers: Customer[], towers: Record<number, Tower['kind']> = {}): DefenseState {
  const s = createDefense(1, 40);
  return {
    ...s,
    phase: 'WAVE',
    customers,
    queue: [],
    towers: s.towers.map((_, i) =>
      towers[i]
        ? { kind: towers[i], level: 1 as const, readyInMs: TOWERS[towers[i]].cooldownMs }
        : null,
    ),
  };
}

const firstLettersDiffer = (s: DefenseState) =>
  new Set(s.customers.map((c) => c.word.charAt(0))).size === s.customers.length;

/** Plays one wave, serving whoever is furthest along every `everyMs`. */
function playWave(s: DefenseState, everyMs: number, check?: (s: DefenseState) => void) {
  let state = startWave(s);
  for (let steps = 0; state.phase === 'WAVE'; steps++) {
    if (steps > 100_000) throw new Error('the wave never ended');
    state = stepDefense(state, 50);
    if (everyMs > 0 && steps % (everyMs / 50) === 0) {
      const next = [...state.customers].sort((a, b) => b.position - a.position)[0];
      if (next) state = serveWord(state, next.id);
    }
    check?.(state);
  }
  return state;
}

describe('waves', () => {
  it('grows, speeds up and brings new kinds', () => {
    expect([waveSize(1), waveSize(10)]).toEqual([8, 26]);
    expect([spawnIntervalMs(1), spawnIntervalMs(30)]).toEqual([2500, 900]);
    expect(crossingMs(1, 40)).toBe(21_500);
    expect(crossingMs(40, 40)).toBe(8000);
    expect(crossingMs(1, 200)).toBe(21_500 * 0.5);
    expect(crossingMs(1, 10)).toBe(21_500 * 1.8);

    const seen = (wave: number) =>
      new Set(
        Array.from({ length: 40 }, (_, seed) => previewWave({ seed, draws: 0, wave })).flat(),
      );
    expect([...seen(1)]).toEqual(['NORMAL']);
    expect([...seen(2)].sort()).toEqual(['FAST', 'NORMAL']);
    expect([...seen(4)].sort()).toEqual(['BIG', 'FAST', 'NORMAL', 'VIP']);
  });

  it('ends every fifth wave with one boss', () => {
    for (const wave of [5, 10]) {
      const kinds = previewWave({ seed: 3, draws: 0, wave });
      expect(kinds).toHaveLength(waveSize(wave) + 1);
      expect(kinds.filter((k) => k === 'BOSS')).toEqual(['BOSS']);
      expect(kinds.at(-1)).toBe('BOSS');
    }
    expect(previewWave({ seed: 3, draws: 0, wave: 6 })).not.toContain('BOSS');
  });

  it('starts the wave it showed in advance', () => {
    const s = createDefense(9, 40, { firstWave: 5 });
    expect(startWave(s).queue).toEqual(previewWave(s));
    expect(startWave(startWave(s))).toEqual(startWave(s));
  });

  it('gives each kind words of its size', () => {
    let s = startWave(createDefense(4, 40, { firstWave: 10, extraHearts: 500 }));
    const words: Partial<Record<CustomerKind, string[]>> = {};
    while (s.phase === 'WAVE') {
      s = stepDefense(s, 500);
      for (const c of s.customers) (words[c.kind] ??= []).push(c.word);
      expect(firstLettersDiffer(s)).toBe(true);
    }
    expect(Object.keys(words).sort()).toEqual(['BIG', 'BOSS', 'FAST', 'NORMAL', 'VIP']);
    for (const [kind, list] of Object.entries(words) as [CustomerKind, string[]][]) {
      const [min, max] = CUSTOMERS[kind].letters;
      for (const word of list) {
        if (kind === 'VIP') expect(word).toMatch(/^[A-Z][a-z]+[.,!?]$/);
        else expect(word).toMatch(/^[a-z]+$/);
        const letters = kind === 'VIP' ? word.length - 1 : word.length;
        expect(letters).toBeGreaterThanOrEqual(min);
        expect(letters).toBeLessThanOrEqual(max);
      }
    }
  });
});

describe('serving', () => {
  it('pays for the letters and takes one word at a time', () => {
    const s = scene([customer('big', 'BIG', 10, 'kitchen'), customer('a', 'NORMAL', 5, 'rice')]);
    const once = serveWord(s, 'big');
    expect(once.coins).toBe(s.coins + 7);
    const big = once.customers.find((c) => c.id === 'big')!;
    expect(big).toMatchObject({ hp: 2, position: 10 });
    expect(big.word).not.toBe('kitchen');
    expect(firstLettersDiffer(once)).toBe(true);
    expect(once.served).toBe(0);
    const done = serveWord(serveWord(once, 'big'), 'big');
    expect(done.served).toBe(1);
    expect(done.customers.map((c) => c.id)).toEqual(['a']);
    expect(serveWord(done, 'big')).toBe(done);
  });

  it('ends the wave when the last customer is served', () => {
    const s = serveWord(scene([customer('a', 'NORMAL', 5)]), 'a');
    expect(s).toMatchObject({ phase: 'BUILD', cleared: 1, wave: 2, flawless: true });
    expect(serveWord(s, 'a')).toBe(s);
    expect(stepDefense(s, 1000)).toBe(s);
  });

  it('loses hearts for those who get away, down to the end of the game', () => {
    let s = scene([customer('v', 'VIP', 99.9), customer('n', 'NORMAL', 1)]);
    s = stepDefense(s, 100);
    expect(s).toMatchObject({ hearts: 8, flawless: false, phase: 'WAVE' });
    expect(s.customers.map((c) => c.id)).toEqual(['n']);
    const over = stepDefense({ ...scene([customer('b', 'BOSS', 99.99)]), hearts: 2 }, 100);
    expect(over).toMatchObject({ hearts: 0, phase: 'OVER', cleared: 0 });
    expect(stepDefense(over, 1000)).toBe(over);
    expect(startWave(over)).toBe(over);
  });

  it('walks at its own speed', () => {
    const s = stepDefense(
      scene([customer('n', 'NORMAL', 0), customer('f', 'FAST', 0), customer('b', 'BIG', 0)]),
      1000,
    );
    const [n, f, b] = s.customers.map((c) => c.position);
    expect(n).toBeCloseTo(100 / 21.5, 5);
    expect(f).toBeCloseTo(n! * 1.5, 5);
    expect(b).toBeCloseTo(n! * 0.6, 5);
  });
});

describe('towers', () => {
  const spot = DEFENSE_SPOTS[2]; // 42

  it('are bought between waves, once per spot, and raised once', () => {
    let s = { ...createDefense(1, 40), coins: 200 };
    s = buildTower(s, 'wasabi', 0);
    expect(s).toMatchObject({ coins: 170 });
    expect(buildTower(s, 'soy', 0)).toBe(s);
    s = buildTower(s, 'wasabi', 0);
    expect(s.towers[0]).toMatchObject({ kind: 'wasabi', level: 2 });
    expect(s.coins).toBe(140);
    expect(buildTower(s, 'wasabi', 0)).toBe(s);
    expect(buildTower({ ...s, coins: 49 }, 'soy', 1).towers[1]).toBeNull();
    const fighting = startWave(s);
    expect(buildTower(fighting, 'soy', 1)).toBe(fighting);
    expect(towerRange({ kind: 'soy', level: 2 })).toBeCloseTo(10.4);
  });

  it('wasabi halves the speed in range', () => {
    const s = stepDefense(
      scene([customer('in', 'NORMAL', spot - 5), customer('out', 'NORMAL', 60)], { 2: 'wasabi' }),
      1000,
    );
    const [slow, fast] = s.customers;
    expect(slow!.position - (spot - 5)).toBeCloseTo((fast!.position - 60) / 2, 5);
  });

  it('soy takes a word from up to three in range every six seconds', () => {
    // they walk about 17 units before the tower is ready
    const crowd = [0, 1, 2, 3].map((i) => customer(`c${i}`, 'BIG', spot - 20 + i));
    let s = stepDefense(scene([...crowd, customer('far', 'BIG', 5)], { 2: 'soy' }), 5900);
    expect(s.customers.every((c) => c.hp === 3)).toBe(true);
    s = stepDefense(s, 100);
    expect(s.customers.map((c) => c.hp)).toEqual([3, 2, 2, 2, 3]);
    expect(s.coins).toBe(40);
  });

  it('ginger takes one from the furthest along, with a longer reach', () => {
    let s = scene([customer('a', 'NORMAL', 25), customer('b', 'NORMAL', 30)], { 2: 'ginger' });
    s = stepDefense(s, 5000);
    expect(s.customers.map((c) => c.id)).toEqual(['a']);
    expect(s).toMatchObject({ served: 1, coins: 40 });
  });

  it('never takes a boss’s last word, and waits for someone it can serve', () => {
    const boss = { ...customer('boss', 'BOSS', spot - 3), hp: 1 };
    const s = stepDefense(scene([boss], { 2: 'ginger' }), 6000);
    expect(s.customers[0]).toMatchObject({ hp: 1 });
    expect(s.towers[2]).toMatchObject({ readyInMs: 0 });
  });

  it('tea wins hearts back after a wave, never above the maximum', () => {
    const base = scene([customer('a', 'NORMAL', 5)], { 0: 'tea' });
    expect(serveWord({ ...base, hearts: 5 }, 'a').hearts).toBe(6);
    expect(serveWord(base, 'a').hearts).toBe(10);
    const raised = base.towers.map((t) => t && { ...t, level: 2 as const });
    expect(serveWord({ ...base, towers: raised, hearts: 5 }, 'a').hearts).toBe(7);
    expect(createDefense(1, 40, { extraHearts: 4 })).toMatchObject({
      hearts: 14,
      maxHearts: 14,
    });
  });
});

describe('a whole game', () => {
  function twentyWaves(seed: number) {
    let s = createDefense(seed, 60);
    while (s.cleared < 20 && s.phase !== 'OVER') {
      // spend what there is, a tower at a time
      s = buildTower(s, 'ginger', 3);
      s = buildTower(s, 'soy', 4);
      s = buildTower(s, 'wasabi', 2);
      s = playWave(s, 400, (now) => expect(firstLettersDiffer(now)).toBe(true));
    }
    return s;
  }

  it('can be played through twenty waves by a quick typist', () => {
    const s = twentyWaves(11);
    expect(s.cleared).toBe(20);
    expect(s.served).toBeGreaterThan(400);
    expect(s.towers.filter(Boolean).length).toBe(3);
  });

  it('is lost by someone who types nothing', () => {
    let s = createDefense(2, 40);
    while (s.phase !== 'OVER') s = playWave(s, 0);
    expect(s).toMatchObject({ hearts: 0, served: 0, flawless: false });
    expect(s.cleared).toBeLessThan(3);
  });

  it('is the same every time for the same seed and moves', () => {
    expect(twentyWaves(5)).toEqual(twentyWaves(5));
    expect(twentyWaves(5)).not.toEqual(twentyWaves(6));
  });
});

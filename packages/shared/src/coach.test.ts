import { describe, expect, it } from 'vitest';
import {
  advice,
  buildDrill,
  COACH_MAX_ITEMS,
  needsPlacement,
  placementText,
  weaknesses,
  type Weakness,
} from './coach';
import type { KeyAggregate } from './keyStats';
import { mulberry32 } from './rng';
import { WORDS } from './words';

const stat = (item: string, attempts: number, errors = 0, ms = 200, samples = attempts) => ({
  item,
  attempts,
  errors,
  totalMs: ms * samples,
  samples,
});
/** ten steady keys, so the usual speed is 200 ms */
const base: KeyAggregate[] = [...'abcdefghij'].map((k) => stat(k, 100));
const items = (list: KeyAggregate[]) => weaknesses([...base, ...list]).map((w) => w.item);

describe('needsPlacement', () => {
  it('wants ten single keys typed 20 times', () => {
    expect(needsPlacement([])).toBe(true);
    expect(needsPlacement(base)).toBe(false);
    expect(needsPlacement(base.slice(1))).toBe(true);
    expect(needsPlacement([...base.slice(1), stat('z', 19), stat('th', 500)])).toBe(true);
    expect(needsPlacement([...base.slice(1), stat('z', 20)])).toBe(false);
  });
});

describe('weaknesses', () => {
  it('judges only items with enough attempts and timings', () => {
    expect(items([stat('q', 19, 19)])).toEqual([]);
    expect(items([stat('q', 20, 10, 200, 9)])).toEqual([]);
    expect(items([stat('q', 20, 10)])).toEqual(['q']);
  });

  it('keeps only scores above 5', () => {
    expect(items([stat('q', 40, 1)])).toEqual([]); // 2.5% errors score 5
    expect(items([stat('q', 40, 2)])).toEqual(['q']); // 5% errors score 10
    expect(items([stat('q', 100, 0, 218)])).toEqual([]); // 1.09× usual scores 4.5
    expect(items([stat('q', 100, 0, 240)])).toEqual(['q']);
    expect(items([stat('q', 100, 0, 50)])).toEqual([]); // fast is not a weakness
  });

  it('ranks the worst first and names the reason', () => {
    const found = weaknesses([
      ...base,
      stat('q', 100, 10), // 20
      stat('th', 100, 0, 600), // 100
      stat('z', 100, 40, 300), // 105
    ]);
    expect(found.map((w) => [w.item, w.reason])).toEqual([
      ['z', 'errors'],
      ['th', 'speed'],
      ['q', 'errors'],
    ]);
    expect(found[1]).toMatchObject({ errorPct: 0, avgMs: 600, slowFactor: 3, score: 100 });
  });

  it('returns at most five', () => {
    const many = [...'klmnopqr'].map((k) => stat(k, 50, 25));
    expect(items(many)).toHaveLength(COACH_MAX_ITEMS);
  });
});

describe('advice', () => {
  const w: Weakness = {
    item: 'th',
    score: 50,
    errorPct: 12.4,
    avgMs: 300,
    slowFactor: 1.52,
    reason: 'errors',
  };

  it('says what is wrong', () => {
    expect(advice(w)).toBe('You miss "th" 12% of the time. Slow down just before it.');
    expect(advice({ ...w, reason: 'speed' })).toBe(
      '"th" takes you 1.5× your usual time. Drill it until it flows.',
    );
  });
});

describe('drills', () => {
  const check = (text: string, minChars: number) => {
    expect(text.length).toBeGreaterThanOrEqual(minChars);
    expect(text.endsWith(' ')).toBe(true);
    const words = text.trimEnd().split(' ');
    for (let i = 1; i < words.length; i++) expect(words[i]).not.toBe(words[i - 1]);
    return words;
  };

  it('puts a target in at least 60% of the words, over many seeds', () => {
    for (let seed = 0; seed < 100; seed++) {
      const targets = ['q', 'th'];
      const words = check(buildDrill(mulberry32(seed), targets, WORDS, 200), 200);
      const hits = words.filter((w) => targets.some((t) => w.includes(t)));
      expect(hits.length / words.length).toBeGreaterThanOrEqual(0.6);
    }
  });

  it('copes with few or no matching words', () => {
    const single = check(buildDrill(mulberry32(1), ['z'], ['zoo', 'ant', 'bee'], 60), 60);
    expect(single.filter((w) => w === 'zoo').length).toBeGreaterThan(0);
    check(buildDrill(mulberry32(1), ['@'], WORDS, 100), 100);
    check(buildDrill(mulberry32(1), [], ['a', 'b'], 40), 40);
  });

  it('gives the same drill for the same seed', () => {
    expect(buildDrill(mulberry32(9), ['e'], WORDS, 100)).toBe(
      buildDrill(mulberry32(9), ['e'], WORDS, 100),
    );
    expect(buildDrill(mulberry32(8), ['e'], WORDS, 100)).not.toBe(
      buildDrill(mulberry32(9), ['e'], WORDS, 100),
    );
  });

  it('placement covers the whole alphabet', () => {
    for (let seed = 0; seed < 20; seed++) {
      const text = placementText(mulberry32(seed), WORDS, 300);
      check(text, 300);
      expect(new Set(text.replace(/ /g, '')).size).toBe(26);
    }
    check(placementText(mulberry32(1), ['aa', 'bb'], 30), 30);
  });
});

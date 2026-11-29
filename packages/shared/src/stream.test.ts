import { describe, expect, it } from 'vitest';
import { buildChunk, splitSentences } from './stream';

const SENTENCES = Array.from(
  { length: 30 },
  (_, i) => `Sentence number ${i} rides the conveyor belt.`,
);

describe('splitSentences', () => {
  it('cuts after sentence ends and keeps usable lengths', () => {
    const long = `${'word '.repeat(45)}end.`;
    expect(
      splitSentences([
        'The salmon rides the belt. Is the chef ready for it? Yes! He is waiting at the counter now.',
        long,
        'Version 2.5 of the menu has no break inside it',
      ]),
    ).toEqual([
      'The salmon rides the belt.',
      'Is the chef ready for it?',
      'He is waiting at the counter now.',
      'Version 2.5 of the menu has no break inside it',
    ]);
  });
});

describe('buildChunk', () => {
  it('gives the same chunk for the same inputs', () => {
    const a = buildChunk(SENTENCES, 42, 3, 200);
    expect(buildChunk([...SENTENCES], 42, 3, 200)).toBe(a);
    expect(buildChunk(SENTENCES, 42, 4, 200)).not.toBe(a);
    expect(buildChunk(SENTENCES, 43, 3, 200)).not.toBe(a);
  });

  it('reaches the length and ends with one space', () => {
    const chunk = buildChunk(SENTENCES, 1, 0, 600);
    expect(chunk.length).toBeGreaterThanOrEqual(600);
    expect(chunk.length).toBeLessThan(600 + 60);
    expect(chunk.endsWith('. ')).toBe(true);
    expect(chunk).not.toContain('  ');
  });

  it('repeats sentences when there are too few, and handles the largest seed', () => {
    const one = ['Only one sentence here.'];
    expect(buildChunk(one, 4294967295, 100000, 60)).toBe(`${one[0]} ${one[0]} ${one[0]} `);
    expect(() => buildChunk([], 1, 0, 10)).toThrow();
  });
});

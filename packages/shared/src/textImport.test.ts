import { describe, expect, it } from 'vitest';
import { validatePassage } from './passageRules';
import { difficulty, normalizeText, splitPassages, stripGutenberg } from './textImport';

const sentence = (n: number, length: number) => `${String(n).padEnd(length - 1, 'a')}.`;

describe('stripGutenberg', () => {
  it('keeps only what lies between the markers', () => {
    const book = [
      'The Project Gutenberg eBook',
      '*** START OF THE PROJECT GUTENBERG EBOOK WALDEN ***',
      'First line.',
      'Second line.',
      '*** END OF THE PROJECT GUTENBERG EBOOK WALDEN ***',
      'Licence text.',
    ].join('\r\n');
    expect(stripGutenberg(book)).toBe('First line.\nSecond line.');
  });

  it('leaves other text alone, and handles a single marker', () => {
    expect(stripGutenberg('a\r\nb')).toBe('a\nb');
    expect(stripGutenberg('x\n*** START OF it\ny')).toBe('y');
    expect(stripGutenberg('x\n*** END OF it\ny')).toBe('x');
  });
});

describe('normalizeText', () => {
  it('straightens quotes and dashes, strips accents and collapses whitespace', () => {
    const raw = '  “Café” — it’s  naïve…\r\n\tsaid ‘Zoë’ – twice.  ';
    expect(normalizeText(raw)).toBe("\"Cafe\" - it's naive... said 'Zoe' - twice.");
  });

  it('removes characters it cannot spell in ASCII', () => {
    expect(normalizeText('a ★ b 漢 c​d')).toBe('a b cd');
  });
});

describe('splitPassages', () => {
  it('packs whole sentences into passages of 150–400 characters', () => {
    const text = Array.from({ length: 12 }, (_, i) => sentence(i, 90)).join(' ');
    const { passages, dropped } = splitPassages(text);
    expect(passages).toHaveLength(3);
    expect(dropped).toBe(0);
    for (const p of passages) {
      expect(p.length).toBe(90 * 4 + 3);
      expect(validatePassage({ text: p })).toBeNull();
    }
  });

  it('drops over-long sentences and a short remainder', () => {
    const text = [
      sentence(1, 200),
      sentence(2, 401),
      sentence(3, 100),
      sentence(4, 400),
      sentence(5, 149),
    ].join(' ');
    // 2 is too long; 3 cannot reach 150 before 4; 5 is a short remainder
    expect(splitPassages(text)).toEqual({
      passages: [sentence(1, 200), sentence(4, 400)],
      dropped: 3,
    });
  });

  it('cuts after a closing quote', () => {
    const a = `"${'a'.repeat(246)}?"`;
    const b = `${'b'.repeat(249)}!`;
    expect(splitPassages(`${a} ${b}`).passages).toEqual([a, b]);
    expect(splitPassages('')).toEqual({ passages: [], dropped: 0 });
  });
});

describe('difficulty', () => {
  it('rates plain text easier than dense text', () => {
    const easy = 'the cat sat on the mat and the dog ran to the sea so we all had fun';
    const hard = 'Quizzical "Jazz-Vexed" mixologists, circa 1847: 36% juxtaposed; XQ-9!';
    expect(difficulty(easy)).toBe(1);
    expect(difficulty(hard)).toBe(5);
    const middle = difficulty('Their estate was large, and their residence was at Norland Park.');
    expect(middle).toBeGreaterThan(1);
    expect(middle).toBeLessThan(5);
    expect(difficulty('')).toBe(1);
  });
});

import { describe, expect, it } from 'vitest';
import { createEngine, progressChars, reduce, restoreEngine, type EngineState } from './engine';
import { rawIndex, stripIndent, typedChars, typedLength } from './code';
import { segmentBoundaries, segmentEnd } from './engine';

const CODE = 'def f(x):\n    if x:\n        return  x\n\n    return 0';
const STRIPPED = 'def f(x):\nif x:\nreturn  x\n\nreturn 0';

const type = (s: EngineState, chars: string) =>
  [...chars].reduce((acc, char) => reduce(acc, { type: 'insert', char }), s);

describe('code text', () => {
  it('strips only the spaces that open a line', () => {
    expect(stripIndent(CODE)).toBe(STRIPPED);
    expect(stripIndent('  a b\n  c ')).toBe('a b\nc ');
    expect(stripIndent('plain words here')).toBe('plain words here');
  });

  it('counts typed characters without indentation', () => {
    expect(typedLength(CODE, 10)).toBe(10); // the first line and its newline
    expect(typedLength(CODE, 14)).toBe(10); // indentation adds nothing
    expect(typedLength(CODE, 15)).toBe(11);
    expect(typedLength(CODE, CODE.length)).toBe(STRIPPED.length);
    expect(typedLength(CODE, 0)).toBe(0);
    expect(typedChars({ text: CODE, kind: 'code' }, 14)).toBe(10);
    expect(typedChars({ text: CODE, kind: 'prose' }, 14)).toBe(14);
  });

  it('maps stripped positions back past the indentation', () => {
    expect(rawIndex(CODE, 0)).toBe(0);
    expect(rawIndex(CODE, 9)).toBe(9); // the newline
    expect(rawIndex(CODE, 10)).toBe(14); // "if", indentation done
    expect(rawIndex(CODE, STRIPPED.length)).toBe(CODE.length);
    expect(rawIndex(CODE, 9999)).toBe(CODE.length);
    for (let i = 0; i < STRIPPED.length; i++) {
      expect(CODE[rawIndex(CODE, i)]).toBe(STRIPPED[i]);
      expect(typedLength(CODE, rawIndex(CODE, i))).toBe(i);
    }
  });
});

describe('the engine on code', () => {
  it('ends segments at spaces and newlines, and boundaries agree', () => {
    expect(segmentEnd(CODE, 0)).toBe(4);
    expect(segmentEnd(CODE, 4)).toBe(10);
    const bounds = segmentBoundaries(CODE);
    for (let i = 1; i < bounds.length; i++) {
      expect(segmentEnd(CODE, bounds[i - 1]!)).toBe(bounds[i]);
    }
    expect(bounds.at(-1)).toBe(CODE.length);
  });

  it('commits a line with Enter and fills in the next indentation', () => {
    let s = createEngine(CODE, 0, { autoIndent: true });
    s = type(s, 'def f(x):');
    expect(s.committed).toBe(4);
    s = type(s, '\n');
    expect(s).toMatchObject({ committed: 14, input: '', lastEvent: 'commit' });
    s = type(s, 'if x:\n');
    expect(s.committed).toBe(CODE.indexOf('return'));
    expect(s.totalKeystrokes).toBe(16);
  });

  it('types the whole snippet with only the stripped characters', () => {
    const s = type(createEngine(CODE, 0, { autoIndent: true }), STRIPPED);
    expect(s).toMatchObject({ finished: true, committed: CODE.length });
    expect(s.correctKeystrokes).toBe(STRIPPED.length);
    expect(progressChars(s)).toBe(CODE.length);
  });

  it('skips indentation that opens the text', () => {
    expect(createEngine('  x = 1', 0, { autoIndent: true }).committed).toBe(2);
    expect(createEngine('  x = 1').committed).toBe(0);
  });

  it('leaves indentation to the typist without autoIndent', () => {
    const s = type(createEngine(CODE), 'def f(x):\n');
    expect(s.committed).toBe(10);
  });

  it('never lets backspace cross a commit', () => {
    let s = type(createEngine(CODE, 0, { autoIndent: true }), 'def f(x):\n');
    s = reduce(s, { type: 'backspace' });
    expect(s.committed).toBe(14);
    expect(reduce(s, { type: 'clearWord' }).committed).toBe(14);
  });

  it('keeps autoIndent when restored', () => {
    const snap = { committed: 14, totalKeystrokes: 10, correctKeystrokes: 10 };
    const s = type(restoreEngine(CODE, snap, { autoIndent: true }), 'if x:\n');
    expect(s.committed).toBe(CODE.indexOf('return'));
  });
});

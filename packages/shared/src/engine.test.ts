import { describe, expect, it } from 'vitest';
import {
  correctPrefixLength,
  appendText,
  createEngine,
  currentSegment,
  hasError,
  progressChars,
  reduce,
  restoreEngine,
  segmentBoundaries,
  segmentEnd,
  type EngineAction,
  type EngineState,
} from './engine';

const TEXT = 'Call me Ishmael.';

function typeKeys(state: EngineState, keys: string[]): EngineState {
  return keys.reduce((s, k) => {
    const action: EngineAction =
      k === 'BS'
        ? { type: 'backspace' }
        : k === 'CLR'
          ? { type: 'clearWord' }
          : { type: 'insert', char: k };
    return reduce(s, action);
  }, state);
}

const chars = (s: string) => s.split('');

describe('segments', () => {
  it('splits words with trailing spaces', () => {
    const segs: string[] = [];
    let c = 0;
    while (c < TEXT.length) {
      segs.push(currentSegment(TEXT, c));
      c = segmentEnd(TEXT, c);
    }
    expect(segs).toEqual(['Call ', 'me ', 'Ishmael.']);
  });

  it('computes boundaries', () => {
    expect(segmentBoundaries(TEXT)).toEqual([0, 5, 8, 16]);
    expect(segmentBoundaries('one')).toEqual([0, 3]);
  });

  it.each([
    ['Cal', 'Call ', 3],
    ['Cx', 'Call ', 1],
    ['', 'Call ', 0],
    ['Call x', 'Call ', 5],
  ])('correctPrefixLength(%j, %j) = %i', (input, seg, n) => {
    expect(correctPrefixLength(input, seg)).toBe(n);
  });
});

describe('reduce', () => {
  it('commits a word on its trailing space', () => {
    const s = typeKeys(createEngine(TEXT), chars('Call '));
    expect(s.committed).toBe(5);
    expect(s.input).toBe('');
    expect(s.lastEvent).toBe('commit');
  });

  it('does not commit without the space', () => {
    const s = typeKeys(createEngine(TEXT), chars('Call'));
    expect(s.committed).toBe(0);
    expect(s.input).toBe('Call');
    expect(progressChars(s)).toBe(4);
  });

  it('finishes on the last word without a space', () => {
    const s = typeKeys(createEngine(TEXT), chars(TEXT));
    expect(s.finished).toBe(true);
    expect(s.committed).toBe(TEXT.length);
    expect(s.lastEvent).toBe('finish');
    expect(s.correctKeystrokes).toBe(TEXT.length);
  });

  it('reports error-start then error', () => {
    let s = typeKeys(createEngine(TEXT), ['C', 'x']);
    expect(s.lastEvent).toBe('error-start');
    expect(hasError(s)).toBe(true);
    s = reduce(s, { type: 'insert', char: 'y' });
    expect(s.lastEvent).toBe('error');
  });

  it('stops progress at the first error', () => {
    const s = typeKeys(createEngine(TEXT), chars('Cxll'));
    expect(progressChars(s)).toBe(1);
  });

  it('never commits while in error, even past the segment end', () => {
    const s = typeKeys(createEngine(TEXT), chars('Cxll me'));
    expect(s.committed).toBe(0);
    expect(hasError(s)).toBe(true);
  });

  it('blocks input beyond 10 error chars but still counts the keystroke', () => {
    let s = typeKeys(createEngine(TEXT), ['C', ...chars('xxxxxxxxxx')]);
    expect(s.input).toBe('Cxxxxxxxxxx');
    s = reduce(s, { type: 'insert', char: 'z' });
    expect(s.lastEvent).toBe('blocked');
    expect(s.input).toBe('Cxxxxxxxxxx');
    expect(s.totalKeystrokes).toBe(12);
  });

  it('backspacing out of an error restores the error-free state', () => {
    const s = typeKeys(createEngine(TEXT), ['C', 'x', 'BS']);
    expect(hasError(s)).toBe(false);
    expect(s.input).toBe('C');
    expect(s.lastEvent).toBe('delete');
  });

  it('backspace on empty input is a no-op and not counted', () => {
    const s0 = typeKeys(createEngine(TEXT), chars('Call '));
    const s = reduce(s0, { type: 'backspace' });
    expect(s.committed).toBe(5);
    expect(s.totalKeystrokes).toBe(s0.totalKeystrokes);
    expect(s.lastEvent).toBe('none');
  });

  it('clearWord empties the input', () => {
    const s = typeKeys(createEngine(TEXT), [...chars('Cax'), 'CLR']);
    expect(s.input).toBe('');
    expect(s.lastEvent).toBe('delete');
  });

  it('counts accuracy keystrokes', () => {
    const s = typeKeys(createEngine(TEXT), ['C', 'x', 'BS', 'a', 'l', 'l', ' ']);
    expect(s.totalKeystrokes).toBe(6);
    expect(s.correctKeystrokes).toBe(5);
    expect(s.committed).toBe(5);
  });

  it('a correct char typed after an error is not counted correct', () => {
    const s = typeKeys(createEngine(TEXT), ['C', 'x', 'l']);
    expect(s.correctKeystrokes).toBe(1);
    expect(s.totalKeystrokes).toBe(3);
  });

  it('ignores actions once finished', () => {
    const done = typeKeys(createEngine(TEXT), chars(TEXT));
    const s = typeKeys(done, ['x', 'BS', 'CLR']);
    expect(s).toBe(done);
  });

  it('ignores multi-character inserts', () => {
    const s0 = createEngine(TEXT);
    expect(reduce(s0, { type: 'insert', char: 'Ca' })).toBe(s0);
  });

  it('is case sensitive', () => {
    const s = typeKeys(createEngine(TEXT), ['c']);
    expect(hasError(s)).toBe(true);
  });
});

describe('createEngine / restoreEngine', () => {
  it('can start mid-text', () => {
    const s = typeKeys(createEngine(TEXT, 8), chars('Ishmael.'));
    expect(s.finished).toBe(true);
  });

  it('restores counters with empty input', () => {
    const s = restoreEngine(TEXT, { committed: 5, totalKeystrokes: 7, correctKeystrokes: 5 });
    expect(s.committed).toBe(5);
    expect(s.input).toBe('');
    expect(s.totalKeystrokes).toBe(7);
    expect(s.correctKeystrokes).toBe(5);
    expect(s.finished).toBe(false);
  });
});

describe('appendText', () => {
  it('adds text without finishing or losing progress', () => {
    let s = createEngine('ab ');
    for (const char of 'ab ') s = reduce(s, { type: 'insert', char });
    expect(s.finished).toBe(true);
    const more = appendText(s, 'cd ');
    expect(more).toMatchObject({ text: 'ab cd ', committed: 3, finished: false });
    expect(more.totalKeystrokes).toBe(3);
    expect(appendText(createEngine(''), 'x ').finished).toBe(false);
  });
});

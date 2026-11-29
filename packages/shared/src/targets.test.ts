import { describe, expect, it } from 'vitest';
import { mulberry32 } from './rng';
import { createTargets, pickWord, reduceTargets, type TargetState } from './targets';

const add = (s: TargetState, id: string, word: string) =>
  reduceTargets(s, { type: 'add', target: { id, word } });
const type = (s: TargetState, chars: string) =>
  [...chars].reduce((acc, char) => reduceTargets(acc, { type: 'insert', char }), s);
const board = () => add(add(createTargets(), '1', 'rice'), '2', 'nori');

describe('targets', () => {
  it('starts empty', () => {
    expect(createTargets()).toEqual({
      targets: [],
      lockedId: null,
      totalKeystrokes: 0,
      correctKeystrokes: 0,
      lastEvent: 'none',
      completedId: null,
    });
  });

  it('locks the word whose first letter is typed', () => {
    const s = type(board(), 'n');
    expect(s).toMatchObject({ lockedId: '2', lastEvent: 'lock', correctKeystrokes: 1 });
    expect(s.targets.map((t) => t.typed)).toEqual([0, 1]);
  });

  it('counts a miss when no word starts with the key', () => {
    const s = type(board(), 'x');
    expect(s).toMatchObject({
      lockedId: null,
      lastEvent: 'miss',
      totalKeystrokes: 1,
      correctKeystrokes: 0,
    });
  });

  it('advances the locked word and ignores a wrong key', () => {
    const locked = type(board(), 'no');
    expect(locked).toMatchObject({ lastEvent: 'hit', lockedId: '2' });
    // 'r' starts "rice", but the lock holds
    const wrong = type(locked, 'x');
    expect(wrong.lastEvent).toBe('miss');
    expect(wrong.targets).toEqual(locked.targets);
    expect(wrong.lockedId).toBe('2');
  });

  it('removes a completed word and unlocks', () => {
    const s = type(board(), 'nori');
    expect(s).toMatchObject({ lockedId: null, lastEvent: 'complete', completedId: '2' });
    expect(s.targets.map((t) => t.id)).toEqual(['1']);
    expect(type(s, 'r').completedId).toBeNull();
  });

  it('completes a one-letter word at once', () => {
    const s = type(add(createTargets(), 'a', 'a'), 'a');
    expect(s).toMatchObject({ lastEvent: 'complete', completedId: 'a', targets: [] });
  });

  it('is case sensitive', () => {
    expect(type(board(), 'R').lastEvent).toBe('miss');
  });

  it('release resets the locked word', () => {
    const s = reduceTargets(type(board(), 'ri'), { type: 'release' });
    expect(s).toMatchObject({ lockedId: null, lastEvent: 'release' });
    expect(s.targets[0]!.typed).toBe(0);
    expect(reduceTargets(s, { type: 'release' })).toBe(s);
  });

  it('removing the locked word unlocks', () => {
    const s = reduceTargets(type(board(), 'r'), { type: 'remove', id: '1' });
    expect(s).toMatchObject({ lockedId: null });
    expect(s.targets.map((t) => t.id)).toEqual(['2']);
    expect(reduceTargets(s, { type: 'remove', id: 'zz' })).toBe(s);
  });

  it('ignores a duplicate id, an empty word and multi-character inserts', () => {
    const s = board();
    expect(add(s, '1', 'other')).toBe(s);
    expect(add(s, '3', '')).toBe(s);
    expect(reduceTargets(s, { type: 'insert', char: 'ri' })).toBe(s);
  });
});

describe('pickWord', () => {
  it('avoids taken first letters', () => {
    const rng = mulberry32(3);
    for (let i = 0; i < 50; i++) {
      expect(pickWord(rng, ['rice', 'roll', 'nori'], new Set(['r']))).toBe('nori');
    }
    expect(pickWord(rng, ['rice'], new Set(['r']))).toBeNull();
    expect(pickWord(rng, [], new Set())).toBeNull();
  });
});

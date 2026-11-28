import { describe, expect, it } from 'vitest';
import { formatAcc, formatDuration, formatWpm, ordinal } from './format';

describe('format', () => {
  it.each([
    [1, '1st'],
    [2, '2nd'],
    [3, '3rd'],
    [4, '4th'],
    [11, '11th'],
    [12, '12th'],
    [13, '13th'],
    [21, '21st'],
    [22, '22nd'],
    [103, '103rd'],
  ])('ordinal(%i) = %s', (n, s) => expect(ordinal(n)).toBe(s));

  it('formats durations, wpm, accuracy', () => {
    expect(formatDuration(41250)).toBe('0:41');
    expect(formatDuration(61000)).toBe('1:01');
    expect(formatWpm(63.6)).toBe('64');
    expect(formatAcc(97.345)).toBe('97.3%');
  });
});

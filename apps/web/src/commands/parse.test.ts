import { describe, expect, it } from 'vitest';
import { didYouMean, matchScore, resolve } from './match';
import { parseLine, tokenize, usage } from './parse';
import { ALL, CTX, LEADERBOARD, NOTICE, PLAY } from './testCommands';

const parse = (line: string) => parseLine(line, ALL, CTX);

describe('tokenize', () => {
  it('splits on spaces and keeps quoted spaces', () => {
    expect(tokenize('  notice 5  "Final in  5" --x ').map((t) => t.text)).toEqual([
      'notice',
      '5',
      'Final in  5',
      '--x',
    ]);
    expect(tokenize('say "half open').at(-1)).toMatchObject({ text: 'half open', open: true });
  });
});

describe('matchScore', () => {
  it('ranks exact, then prefix, then letters in order', () => {
    const exact = matchScore('play', 'play')!;
    const prefix = matchScore('pl', 'play')!;
    const loose = matchScore('lb', 'leaderboard')!;
    expect(exact).toBeGreaterThan(prefix);
    expect(prefix).toBeGreaterThan(loose);
    expect(loose).toBeGreaterThan(0);
    expect(matchScore('xyz', 'play')).toBeNull();
    expect(matchScore('PL', 'play')).toBe(prefix);
  });

  it('prefers the shorter name and the closer letters', () => {
    expect(matchScore('pr', 'profile')!).toBeGreaterThan(matchScore('pr', 'practice')!);
    expect(matchScore('bo', 'boss')!).toBeGreaterThan(matchScore('bo', 'leaderboard')!);
  });
});

describe('resolve and didYouMean', () => {
  const names = (s: string) => [s];
  it('needs a clear winner', () => {
    expect(resolve('p', ['practice', 'public'], names)).toBeUndefined();
    expect(resolve('pr', ['practice', 'public'], names)).toBe('practice');
    expect(resolve('wo', ['mist', 'whiteout'], names)).toBe('whiteout');
  });
  it('suggests names within two edits', () => {
    expect(didYouMean('plya', ['play', 'profile'])).toBe('play');
    expect(didYouMean('zzzz', ['play'])).toBeNull();
  });
});

describe('parseLine', () => {
  it('reads positional words, switches and options in any order', () => {
    expect(parse('play prac --fog wh --sudden')).toEqual({
      ok: true,
      command: PLAY,
      args: { mode: 'practice', fog: 'whiteout', sudden: true },
    });
    expect(parse('start --difficulty 3 boss')).toMatchObject({
      ok: true,
      args: { mode: 'boss', difficulty: 3 },
    });
    expect(parse('lb')).toMatchObject({ ok: true, command: LEADERBOARD, args: {} });
  });

  it('takes the rest of the line, quoted or not', () => {
    expect(parse('notice 5 Final in five minutes')).toMatchObject({
      ok: true,
      command: NOTICE,
      args: { minutes: 5, text: 'Final in five minutes' },
    });
    expect(parse('notice 5 "--not an option"')).toMatchObject({
      ok: true,
      args: { text: '--not an option' },
    });
  });

  it('explains what went wrong', () => {
    expect(parse('')).toMatchObject({ ok: false, error: /^Type a command/ });
    expect(parse('plya boss')).toMatchObject({
      ok: false,
      error: 'Unknown command "plya". Did you mean "play"?',
    });
    expect(parse('qqqqqq')).toMatchObject({ ok: false, error: /Type help/ });
    const usageLine = 'Usage: play <mode> [--sudden] [--fog <fog>] [--difficulty <difficulty>]';
    expect(parse('play')).toEqual({
      ok: false,
      command: PLAY,
      error: `Missing mode. ${usageLine}`,
    });
    expect(parse('play bos')).toMatchObject({ ok: true });
    expect(parse('play bas')).toMatchObject({
      error: /^"bas" is not a mode. Did you mean "boss"\?/,
    });
    expect(parse('play xyzzy')).toMatchObject({ error: /Choose from: practice, public, boss\./ });
    expect(parse('play boss --fog')).toMatchObject({ error: /^--fog needs a value\./ });
    expect(parse('play boss --nope')).toMatchObject({ error: /^Unknown option --nope\./ });
    expect(parse('play boss again')).toMatchObject({ error: /^Too many words\./ });
    expect(parse('play boss --difficulty hard')).toMatchObject({
      error: /^"hard" is not a number\./,
    });
  });

  it('writes the usage line', () => {
    expect(usage(NOTICE)).toBe('notice <minutes> <text…>');
    expect(usage(LEADERBOARD)).toBe('leaderboard [board]');
  });
});

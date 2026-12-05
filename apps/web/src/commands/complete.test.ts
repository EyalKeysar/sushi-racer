import { describe, expect, it } from 'vitest';
import { complete } from './complete';
import { ALL, CTX } from './testCommands';

const lines = (line: string, recent: string[] = []) =>
  complete(line, ALL, CTX, recent).map((s) => s.line);

describe('complete', () => {
  it('offers every command for an empty line, recent ones first', () => {
    expect(lines('')).toEqual(['leaderboard ', 'notice ', 'play ', 'profile ']);
    expect(lines('', ['profile', 'notice'])).toEqual([
      'profile ',
      'notice ',
      'leaderboard ',
      'play ',
    ]);
  });

  it('completes the first word by name or alias, best first', () => {
    expect(lines('p')).toEqual(['play ', 'profile ']);
    expect(lines('st')).toEqual(['play ']);
    expect(lines('lb')).toEqual(['leaderboard ']);
    expect(complete('pl', ALL, CTX)[0]).toEqual({
      line: 'play ',
      label: 'play',
      summary: 'Start a game mode',
    });
  });

  it('completes the second word from its choices, then the options', () => {
    // in the order they are defined, as the Play page lists the modes
    expect(lines('play ')).toEqual([
      'play practice ',
      'play public ',
      'play boss ',
      'play --sudden ',
      'play --fog ',
      'play --difficulty ',
    ]);
    expect(lines('play pr')).toEqual(['play practice ']);
    expect(lines('  play  bo')).toEqual(['  play  boss ']);
  });

  it('completes options and their values, leaving out those already used', () => {
    expect(lines('play boss --')).toEqual([
      'play boss --fog ',
      'play boss --sudden ',
      'play boss --difficulty ',
    ]);
    expect(lines('play boss --fog ')).toEqual([
      'play boss --fog mist ',
      'play boss --fog fog ',
      'play boss --fog whiteout ',
    ]);
    expect(lines('play boss --fog w')).toEqual(['play boss --fog whiteout ']);
    expect(lines('play boss --sudden -')).not.toContain('play boss --sudden --sudden ');
  });

  it('offers nothing for free text or an unknown command', () => {
    expect(lines('profile ')).toEqual([]);
    expect(lines('zzz ')).toEqual([]);
  });
});

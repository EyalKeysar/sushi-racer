import type { Command, CommandContext } from './types';

/** A few commands shaped like the real ones, for the parser and matcher tests. */

export const CTX: CommandContext = { path: '/', navigate: () => {}, signedIn: false, admin: false };

const nothing = () => {};

export const PLAY: Command = {
  id: 'play',
  words: ['play', 'start'],
  summary: 'Start a game mode',
  group: 'play',
  args: [
    {
      name: 'mode',
      kind: 'choice',
      choices: () => [
        { value: 'practice', summary: 'Just you and the belt' },
        { value: 'public', summary: 'Race others now' },
        { value: 'boss', summary: 'Fight your weak keys' },
      ],
    },
    { name: 'sudden', kind: 'switch', flag: true, summary: 'Sudden Death' },
    {
      name: 'fog',
      kind: 'choice',
      flag: true,
      summary: 'Fog of Rice',
      choices: () => [{ value: 'mist' }, { value: 'fog' }, { value: 'whiteout' }],
    },
    { name: 'difficulty', kind: 'number', flag: true },
  ],
  run: nothing,
};

export const LEADERBOARD: Command = {
  id: 'leaderboard',
  words: ['leaderboard', 'board'],
  summary: 'Open the leaderboard',
  group: 'go',
  args: [
    {
      name: 'board',
      kind: 'choice',
      optional: true,
      choices: () => [{ value: 'best' }, { value: 'avg' }],
    },
  ],
  run: nothing,
};

export const NOTICE: Command = {
  id: 'notice',
  words: ['notice'],
  summary: 'Tell everyone something',
  group: 'admin',
  args: [
    { name: 'minutes', kind: 'number' },
    { name: 'text', kind: 'text', rest: true },
  ],
  run: nothing,
};

export const PROFILE: Command = {
  id: 'profile',
  words: ['profile'],
  summary: 'Open a profile',
  group: 'go',
  args: [{ name: 'name', kind: 'text', optional: true }],
  run: nothing,
};

export const ALL = [PLAY, LEADERBOARD, NOTICE, PROFILE];

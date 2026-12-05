import { CODE_LANGUAGES, type CodeLanguage } from '@sushi/shared';
import { reveal } from '../page';
import type { Command } from '../types';

export interface LeaderboardChoice {
  board?: 'best' | 'avg';
  period?: 'all' | 'week';
  language?: CodeLanguage | null;
}

/** The leaderboard's commands: the same choices as its tabs and language select. */
export function leaderboardCommands(select: (next: LeaderboardChoice) => void): Command[] {
  return [
    {
      id: 'board',
      words: ['board'],
      summary: 'Best race or average of the last 10',
      group: 'page',
      args: [
        {
          name: 'board',
          kind: 'choice',
          choices: () => [
            { value: 'best', summary: 'Best race' },
            { value: 'avg', summary: 'Average of the last 10' },
          ],
        },
      ],
      run: ({ board }) => select({ board: board === 'avg' ? 'avg' : 'best' }),
    },
    {
      id: 'period',
      words: ['period'],
      summary: 'All time or this week',
      group: 'page',
      args: [
        {
          name: 'period',
          kind: 'choice',
          choices: () => [
            { value: 'all', summary: 'All time' },
            { value: 'week', summary: 'This week' },
          ],
        },
      ],
      run: ({ period }) => select({ period: period === 'week' ? 'week' : 'all' }),
    },
    {
      id: 'language',
      words: ['language'],
      summary: 'Code races in one language, or every text',
      group: 'page',
      args: [
        {
          name: 'language',
          kind: 'choice',
          choices: () => [
            { value: 'all', summary: 'Every text' },
            ...CODE_LANGUAGES.map((value) => ({ value })),
          ],
        },
      ],
      run: ({ language }) =>
        select({ language: language === 'all' ? null : (language as CodeLanguage) }),
    },
  ];
}

export const PROFILE_CHART_ID = 'profile-speed';
export const PROFILE_RACES_ID = 'profile-races';

/** A profile's commands: they bring its parts into view. */
export const profileCommands = (): Command[] => [
  {
    id: 'speed',
    words: ['speed', 'chart'],
    summary: 'The WPM history graph',
    group: 'page',
    run: () => reveal(PROFILE_CHART_ID),
  },
  {
    id: 'races',
    words: ['races', 'recent'],
    summary: 'The recent races',
    group: 'page',
    run: () => reveal(PROFILE_RACES_ID),
  },
];

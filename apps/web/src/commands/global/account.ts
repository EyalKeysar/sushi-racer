import { CODE_LANGUAGES } from '@sushi/shared';
import type { Command } from '../types';
import type { GlobalDeps } from './deps';

const named = (page: string, name: unknown) =>
  typeof name === 'string' && name ? `${page}?username=${encodeURIComponent(name)}` : page;

/** The leaderboard and profiles, and signing in and out (never with a password: §2.6). */
export function accountCommands(deps: GlobalDeps): Command[] {
  return [
    {
      id: 'leaderboard',
      words: ['leaderboard'],
      summary: 'Open the leaderboard',
      group: 'go',
      args: [
        {
          name: 'board',
          kind: 'choice',
          optional: true,
          choices: () => [
            { value: 'best', summary: 'Best single race' },
            { value: 'avg', summary: 'Average of the last races' },
          ],
        },
        {
          name: 'period',
          kind: 'choice',
          optional: true,
          choices: () => [
            { value: 'all', summary: 'All time' },
            { value: 'week', summary: 'This week' },
          ],
        },
        {
          name: 'language',
          kind: 'choice',
          optional: true,
          choices: () => CODE_LANGUAGES.map((l) => ({ value: l })),
        },
      ],
      run: ({ board, period, language }, ctx) => {
        const query = new URLSearchParams({
          board: typeof board === 'string' ? board : 'best',
          period: typeof period === 'string' ? period : 'all',
          ...(typeof language === 'string' ? { language } : {}),
        });
        ctx.navigate(`/leaderboard?${query.toString()}`);
      },
    },
    {
      id: 'profile',
      words: ['profile'],
      summary: 'Your profile, or someone else’s',
      group: 'go',
      args: [{ name: 'name', kind: 'text', optional: true }],
      run: ({ name }, ctx) => {
        const who = typeof name === 'string' ? name : deps.username;
        if (!who) return { error: 'Guests have no profile. Give a name, or sign up first.' };
        ctx.navigate(`/u/${encodeURIComponent(who)}`);
      },
    },
    {
      id: 'account',
      words: ['account', 'password'],
      summary: 'Change your password or sign out other devices',
      group: 'account',
      available: (ctx) => ctx.signedIn || 'Guests have no password. Sign up first.',
      // the password itself is only ever typed on the page (§2.6)
      run: (_args, ctx) => ctx.navigate('/account'),
    },
    {
      id: 'login',
      words: ['login', 'signin'],
      summary: 'Open the log-in page',
      group: 'account',
      available: (ctx) => !ctx.signedIn || 'You are already signed in.',
      args: [{ name: 'name', kind: 'text', optional: true }],
      run: ({ name }, ctx) => ctx.navigate(named('/login', name)),
    },
    {
      id: 'signup',
      words: ['signup', 'register'],
      summary: 'Open the sign-up page',
      group: 'account',
      available: (ctx) => !ctx.signedIn || 'You are already signed in.',
      args: [{ name: 'name', kind: 'text', optional: true }],
      run: ({ name }, ctx) => ctx.navigate(named('/signup', name)),
    },
    {
      id: 'logout',
      words: ['logout', 'signout'],
      summary: 'Log out',
      group: 'account',
      available: (ctx) => ctx.signedIn || 'You are not signed in.',
      confirm: () => 'Log out? Type y to confirm.',
      run: async (_args, ctx) => {
        // leave any race before the identity changes, as the account menu does
        ctx.navigate('/');
        await deps.logout();
        return { message: 'Logged out.' };
      },
    },
  ];
}

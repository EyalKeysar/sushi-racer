import type { Choice, Command, CommandContext } from '../types';
import type { GlobalDeps } from './deps';

interface Page extends Choice {
  to: string;
  /** only shown when this is true */
  when?: (ctx: CommandContext) => boolean;
}

/** The places `go` knows; the game modes are under `play`. */
export const PAGES: readonly Page[] = [
  { value: 'home', to: '/', summary: 'The front page' },
  { value: 'play', to: '/play', summary: 'Every way to play' },
  { value: 'leaderboard', to: '/leaderboard', summary: 'The fastest typists' },
  { value: 'wardrobe', to: '/wardrobe', summary: 'Hats, plates and trails' },
  { value: 'achievements', to: '/achievements', summary: 'What you have unlocked' },
  { value: 'themes', to: '/themes/studio', summary: 'The theme studio' },
  { value: 'passages', to: '/studio', summary: 'The passage studio' },
  { value: 'admin', to: '/admin', summary: 'The control room', when: (ctx) => ctx.admin },
];

export function goCommands(deps: GlobalDeps): Command[] {
  return [
    {
      id: 'go',
      words: ['go', 'open'],
      summary: 'Open a page',
      group: 'go',
      args: [
        {
          name: 'page',
          kind: 'choice',
          choices: (ctx) => PAGES.filter((p) => !p.when || p.when(ctx)),
        },
      ],
      run: ({ page }, ctx) => {
        const found = PAGES.find((p) => p.value === page);
        if (found) ctx.navigate(found.to);
      },
    },
    {
      id: 'back',
      words: ['back'],
      summary: 'Go back a page',
      group: 'go',
      run: () => deps.back(),
    },
  ];
}

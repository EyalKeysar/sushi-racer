import {
  BELT_STYLES,
  contrastProblems,
  PARTICLES,
  SCENERY,
  THEME_TOKENS,
  type ThemeDTO,
  type ThemeSpec,
  type ThemeToken,
} from '@sushi/shared';
import type { Command, CommandResult } from '../types';

const HEX = /^#?([0-9a-f]{6})$/i;

export interface ThemeStudioDeps {
  draft: ThemeSpec;
  change: (next: ThemeSpec) => void;
  account: boolean;
  /** why the draft cannot be used or saved, or null */
  invalid: string | null;
  /** the stored version of the draft, when it is one of yours */
  saved: ThemeDTO | null;
  save: (shared: boolean) => Promise<void>;
  use: () => void;
  remove: (theme: ThemeDTO) => Promise<void>;
}

/** what the Readability card would say about these colours */
function readability(colors: ThemeSpec['colors']): string {
  const problems = contrastProblems(colors);
  return problems.length === 0
    ? 'Everything is easy to read.'
    : `Fix before sharing: ${problems.join('; ')}.`;
}

const pick = (name: string, values: readonly string[]) => ({
  name,
  kind: 'choice' as const,
  choices: () => values.map((value) => ({ value })),
});

/** The theme studio's commands: the same changes as its form, with the same checks. */
export function themeStudioCommands(d: ThemeStudioDeps): Command[] {
  const blocked = (): CommandResult | null => {
    if (!d.account) return { error: 'Log in to save themes on this server.' };
    if (d.invalid) return { error: d.invalid };
    return null;
  };
  const style = (
    key: 'belt' | 'scenery' | 'particles',
    values: readonly string[],
    summary: string,
  ) =>
    ({
      id: key,
      words: [key],
      summary,
      group: 'page',
      args: [pick(key, values)],
      run: (args) => d.change({ ...d.draft, [key]: args[key] } as ThemeSpec),
    }) satisfies Command;

  return [
    {
      id: 'colour',
      words: ['colour', 'color'],
      summary: 'Set one of the colours',
      group: 'page',
      args: [pick('token', THEME_TOKENS), { name: 'hex', kind: 'text', summary: '#rrggbb' }],
      run: ({ token, hex }) => {
        const m = HEX.exec(String(hex));
        if (!m) return { error: `"${String(hex)}" is not a colour. Write it as #rrggbb.` };
        const value = `#${m[1]!.toLowerCase()}`;
        const colors = { ...d.draft.colors, [token as ThemeToken]: value };
        d.change({ ...d.draft, colors });
        return { message: `${String(token)} is now ${value}. ${readability(colors)}` };
      },
    },
    style('belt', BELT_STYLES, 'The belt pattern'),
    style('scenery', SCENERY, 'The scenery behind the belts'),
    style('particles', PARTICLES, 'What drifts across the screen'),
    {
      id: 'use',
      words: ['use'],
      summary: 'Use this theme',
      group: 'page',
      run: () => (d.invalid ? { error: d.invalid } : d.use()),
    },
    {
      id: 'save',
      words: ['save'],
      summary: 'Save this theme on the server',
      group: 'page',
      run: async () => {
        const no = blocked();
        if (no) return no;
        await d.save(d.saved?.shared ?? false);
      },
    },
    {
      id: 'share',
      words: ['share'],
      summary: 'Share it on this server, or stop sharing',
      group: 'page',
      args: [
        {
          name: 'share',
          kind: 'choice',
          optional: true,
          choices: () => [{ value: 'on' }, { value: 'off' }],
        },
      ],
      run: async ({ share }) => {
        const no = blocked();
        if (no) return no;
        const on = share === undefined ? !d.saved?.shared : share === 'on';
        if (on && contrastProblems(d.draft.colors).length > 0) {
          return { error: readability(d.draft.colors) };
        }
        await d.save(on);
      },
    },
    ...(d.saved
      ? [
          {
            id: 'delete',
            words: ['delete'],
            summary: 'Delete this theme from the server',
            group: 'page',
            confirm: () => `Delete ${d.draft.name}? It disappears for everyone on this server.`,
            run: async () => {
              if (d.saved) await d.remove(d.saved);
            },
          } satisfies Command,
        ]
      : []),
  ];
}

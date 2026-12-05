import { SUSHI_KINDS, SUSHI_NAMES, type SushiKind, type ThemeSpec } from '@sushi/shared';
import type { Choice, Command } from '../types';
import type { GlobalDeps } from './deps';

interface WorldChoice extends Choice {
  /** a theme from the server or this browser; built-in worlds have none */
  spec?: ThemeSpec;
  id: string;
  name: string;
}

const slug = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/** The built-in worlds, then your themes and the shared ones, each under a one-word name. */
export function worldChoices(deps: GlobalDeps): WorldChoice[] {
  const out: WorldChoice[] = [{ value: 'classic', id: 'classic', name: 'Classic' }];
  for (const w of deps.worlds) out.push({ value: w.id, id: w.id, name: w.name });
  const custom = deps.customTheme ? [deps.customTheme] : [];
  const server = [...(deps.themes?.mine ?? []), ...(deps.themes?.shared ?? [])].map((t) => t.spec);
  for (const spec of [...server, ...custom]) {
    if (out.some((c) => c.id === spec.id)) continue;
    const name = slug(spec.name);
    const value = name && !out.some((c) => c.value === name) ? name : spec.id;
    out.push({ value, id: spec.id, name: spec.name, spec });
  }
  return out.map((c) => ({ ...c, summary: c.name }));
}

export function lookCommands(deps: GlobalDeps): Command[] {
  return [
    {
      id: 'theme',
      words: ['theme'],
      summary: 'Light or dark',
      group: 'look',
      args: [
        {
          name: 'scheme',
          kind: 'choice',
          choices: () => [{ value: 'light' }, { value: 'dark' }, { value: 'toggle' }],
        },
      ],
      run: ({ scheme }) => {
        const world = deps.worldSpec;
        if (world) {
          return {
            error: `${world.name} is always ${world.scheme}. Type world off to pick light or dark.`,
          };
        }
        const next = scheme === 'toggle' ? (deps.theme === 'dark' ? 'light' : 'dark') : scheme;
        if (next !== deps.theme) deps.toggleTheme();
        return { message: next === 'dark' ? 'Dark theme.' : 'Light theme.' };
      },
    },
    {
      id: 'world',
      words: ['world'],
      summary: 'Pick a world or a saved theme',
      group: 'look',
      args: [
        {
          name: 'world',
          kind: 'choice',
          choices: () => [
            { value: 'list', summary: 'List them all' },
            { value: 'off', summary: 'Back to the classic look' },
            ...worldChoices(deps),
          ],
        },
      ],
      run: ({ world }) => {
        const all = worldChoices(deps);
        if (world === 'list') {
          const lines = all.map(
            (c) =>
              `${c.id === deps.world ? '•' : ' '} ${c.value}${c.value === c.id ? '' : ` – ${c.name}`}`,
          );
          return { message: lines.join('\n'), stay: true };
        }
        const chosen = world === 'off' ? all[0]! : all.find((c) => c.value === world)!;
        if (chosen.spec) deps.applyCustom(chosen.spec);
        else deps.setWorld(chosen.id);
        return { message: `World: ${chosen.name}.` };
      },
    },
    {
      id: 'motion',
      words: ['motion'],
      summary: 'Turn animations on or off',
      group: 'look',
      args: [
        { name: 'motion', kind: 'choice', choices: () => [{ value: 'on' }, { value: 'off' }] },
      ],
      run: ({ motion }) => {
        const reduce = motion === 'off';
        deps.setReduceMotion(reduce);
        return { message: reduce ? 'Reduced motion on.' : 'Motion back on.' };
      },
    },
    {
      id: 'sushi',
      words: ['sushi'],
      summary: 'Change your sushi',
      group: 'look',
      available: () => deps.hasIdentity || 'Wait a moment: the kitchen is still finding you.',
      args: [
        {
          name: 'kind',
          kind: 'choice',
          choices: () => SUSHI_KINDS.map((k) => ({ value: k, summary: SUSHI_NAMES[k] })),
        },
      ],
      run: async ({ kind }) => {
        const sushi = kind as SushiKind;
        await deps.setSushi(sushi);
        return { message: `You are ${SUSHI_NAMES[sushi]} now.` };
      },
    },
  ];
}

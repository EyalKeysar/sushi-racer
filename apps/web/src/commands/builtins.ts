import { usage } from './parse';
import type { Command, CommandGroup } from './types';

const GROUPS: Record<CommandGroup, string> = {
  page: 'On this page',
  play: 'Play',
  go: 'Go',
  look: 'Looks',
  account: 'Account',
  admin: 'Admin',
  help: 'Help',
};

/** Keys that work without the command line, by page (`keys`). */
const PAGE_KEYS: Array<{ path: RegExp; keys: string[] }> = [
  { path: /^\/practice/, keys: ['Esc: a new passage'] },
  { path: /^\/(race|r\/)/, keys: ['Alt+1…8: send an emote'] },
  { path: /^\/raid\/./, keys: ['Esc, then a number: help a teammate', 'Alt+1…8: send an emote'] },
];

const LINE_KEYS = [
  'Ctrl+K, or / when not typing: open the command line',
  'Tab: complete · ↑ ↓: suggestions, or history from an empty line',
  'Enter: run · Esc: close',
  'Enter on a results screen: go again',
];

export interface BuiltinDeps {
  commands: () => readonly Command[];
  history: () => readonly string[];
  clear: () => void;
}

/** help, keys, history and clear: the commands about the command line itself. */
export function builtinCommands({ commands, history, clear }: BuiltinDeps): Command[] {
  return [
    {
      id: 'help',
      words: ['help', '?'],
      summary: 'List what works here, or explain one command',
      group: 'help',
      args: [
        {
          name: 'command',
          kind: 'choice',
          optional: true,
          choices: () => commands().map((c) => ({ value: c.words[0]!, summary: c.summary })),
        },
      ],
      run: ({ command }) => {
        const list = commands();
        if (typeof command === 'string') {
          const found = list.find((c) => c.words[0] === command)!;
          const lines = [usage(found), found.summary];
          if (found.words.length > 1) lines.push(`Also: ${found.words.slice(1).join(', ')}`);
          return { message: lines.join('\n'), stay: true };
        }
        const lines: string[] = [];
        for (const [group, title] of Object.entries(GROUPS)) {
          const inGroup = list.filter((c) => c.group === group);
          if (!inGroup.length) continue;
          lines.push(`${title}:`);
          for (const c of inGroup) lines.push(`  ${c.words[0]} – ${c.summary}`);
        }
        return { message: lines.join('\n'), stay: true };
      },
    },
    {
      id: 'keys',
      words: ['keys', 'shortcuts'],
      summary: "This page's keyboard shortcuts",
      group: 'help',
      run: (_args, ctx) => {
        const page = PAGE_KEYS.filter((p) => p.path.test(ctx.path)).flatMap((p) => p.keys);
        return { message: [...page, ...LINE_KEYS].join('\n'), stay: true };
      },
    },
    {
      id: 'history',
      words: ['history'],
      summary: 'The last commands you ran',
      group: 'help',
      run: () => {
        const lines = history().slice(0, 10);
        return { message: lines.length ? lines.join('\n') : 'Nothing yet.', stay: true };
      },
    },
    {
      id: 'clear',
      words: ['clear', 'cls'],
      summary: 'Clear the results below',
      group: 'help',
      run: () => {
        clear();
        return { stay: true };
      },
    },
  ];
}

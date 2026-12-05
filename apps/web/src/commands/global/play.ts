import {
  CODE_LANGUAGES,
  DIFFICULTY_LEVELS,
  FOG_LEVELS,
  normalizeRoomCode,
  ROOM_CODE_LENGTH,
  type CodeLanguage,
  type FogLevel,
} from '@sushi/shared';
import { DEFAULT_FOG, practiceSearch, type PracticeMode } from '../../hooks/usePracticeMode';
import { MODES } from '../../modes/registry';
import type { Args, Command } from '../types';
import type { GlobalDeps } from './deps';

const OPTIONS = ['sudden', 'fog', 'code', 'difficulty'];

/** Where `play <mode> [options]` leads, or why it cannot. */
export function playAddress(args: Args): { to: string } | { error: string } {
  const mode = MODES.find((m) => m.id === args.mode);
  if (!mode) return { error: `There is no mode called ${String(args.mode)}.` };
  const practice = mode.id === 'practice' || mode.id === 'code';
  const given = OPTIONS.filter((o) => args[o] !== undefined);
  if (!practice) {
    return given.length ? { error: 'Those options only work with practice.' } : { to: mode.to };
  }
  const variants = [args.sudden && 'sudden', args.fog && 'fog', args.code && 'code'];
  const picked = variants.filter(Boolean) as PracticeMode[];
  if (mode.id === 'code' && !picked.includes('code')) picked.push('code');
  if (picked.length > 1) return { error: 'Pick one of --sudden, --fog and --code.' };
  const query = practiceSearch({
    mode: picked[0] ?? 'classic',
    fog: (args.fog as FogLevel | undefined) ?? DEFAULT_FOG,
    language: (args.code as CodeLanguage | undefined) ?? CODE_LANGUAGES[0],
    difficulty: typeof args.difficulty === 'number' ? args.difficulty : null,
  });
  const search = new URLSearchParams(query).toString();
  return { to: `/practice${search ? `?${search}` : ''}` };
}

function roomCode(text: unknown): string | null {
  const code = normalizeRoomCode(String(text ?? ''));
  return code.length === ROOM_CODE_LENGTH ? code : null;
}

const CODE_ERROR = `A code has ${ROOM_CODE_LENGTH} letters and digits, like ABC234.`;

export function playCommands(deps: GlobalDeps): Command[] {
  return [
    {
      id: 'play',
      words: ['play'],
      summary: 'Start a game mode',
      group: 'play',
      args: [
        {
          name: 'mode',
          kind: 'choice',
          choices: () => MODES.map((m) => ({ value: m.id, summary: m.name })),
        },
        { name: 'sudden', kind: 'switch', flag: true, summary: 'Sudden Death practice' },
        {
          name: 'fog',
          kind: 'choice',
          flag: true,
          choices: () => FOG_LEVELS.map((l) => ({ value: l.toLowerCase() })),
        },
        {
          name: 'code',
          kind: 'choice',
          flag: true,
          choices: () => CODE_LANGUAGES.map((l) => ({ value: l })),
        },
        {
          name: 'difficulty',
          kind: 'choice',
          flag: true,
          choices: () => DIFFICULTY_LEVELS.map((n) => ({ value: String(n) })),
        },
      ],
      run: (args, ctx) => {
        const fog = typeof args.fog === 'string' ? args.fog.toUpperCase() : undefined;
        const difficulty = args.difficulty === undefined ? undefined : Number(args.difficulty);
        const where = playAddress({ ...args, fog, difficulty });
        if ('error' in where) return { error: where.error };
        ctx.navigate(where.to);
      },
    },
    {
      id: 'race',
      words: ['race'],
      summary: 'Join a public race',
      group: 'play',
      run: (_args, ctx) => ctx.navigate('/race'),
    },
    {
      id: 'room',
      words: ['room'],
      summary: 'Make a private room for friends',
      group: 'play',
      args: [{ name: 'what', kind: 'choice', choices: () => [{ value: 'new' }] }],
      run: async (_args, ctx) => {
        const code = await deps.createRoom();
        ctx.navigate(`/r/${code}`);
        return { message: `Room ${code} is ready. Share the link with your friends.` };
      },
    },
    {
      id: 'join',
      words: ['join'],
      summary: 'Join a private room by its code',
      group: 'play',
      args: [{ name: 'code', kind: 'text' }],
      run: ({ code }, ctx) => {
        const room = roomCode(code);
        if (!room) return { error: CODE_ERROR };
        ctx.navigate(`/r/${room}`);
      },
    },
    {
      id: 'raid',
      words: ['raid'],
      summary: 'Open a Hungry Chef raid, or join one by code',
      group: 'play',
      args: [{ name: 'code', kind: 'text', optional: true }],
      run: ({ code }, ctx) => {
        if (code === undefined) return void ctx.navigate('/raid');
        const raid = roomCode(code);
        if (!raid) return { error: CODE_ERROR };
        ctx.navigate(`/raid/${raid}`);
      },
    },
  ];
}

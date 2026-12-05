import {
  CODE_LANGUAGES,
  DIFFICULTY_LEVELS,
  FOG_LEVELS,
  type CodeLanguage,
  type FogLevel,
} from '@sushi/shared';
import type { PracticeMode } from '../../hooks/usePracticeMode';
import { PRACTICE_MODES } from '../../hooks/usePracticeMode';
import type { PracticePhase } from '../../hooks/usePracticeSession';
import { action } from '../page';
import type { Command } from '../types';

export interface PracticeCommandDeps {
  phase: PracticePhase;
  newText: () => void;
  retry: () => void;
  setMode: (mode: PracticeMode) => void;
  setFogLevel: (fog: FogLevel) => void;
  setLanguage: (language: CodeLanguage) => void;
  setDifficulty: (level: number | null) => void;
  setGuide: (on: boolean) => void;
}

/** The practice page's commands: the same functions as its tabs, selects and buttons. */
export function practiceCommands(p: PracticeCommandDeps): Command[] {
  const over = p.phase === 'finished' || p.phase === 'failed';
  return [
    action(['new'], 'A new passage (Esc)', p.newText),
    ...(p.phase === 'finished' ? [action(['again'], 'Practise again', p.newText)] : []),
    ...(over ? [action(['retry'], 'Type this text again', p.retry)] : []),
    {
      id: 'mode',
      words: ['mode'],
      summary: 'Classic, Sudden Death, Fog of Rice or Code Kitchen',
      group: 'page',
      args: [
        {
          name: 'mode',
          kind: 'choice',
          choices: () => PRACTICE_MODES.map((m) => ({ value: m.value, summary: m.label })),
        },
      ],
      run: ({ mode }) => p.setMode(mode as PracticeMode),
    },
    {
      id: 'fog',
      words: ['fog'],
      summary: 'Fog of Rice, this thick',
      group: 'page',
      args: [
        {
          name: 'level',
          kind: 'choice',
          choices: () => FOG_LEVELS.map((l) => ({ value: l.toLowerCase() })),
        },
      ],
      run: ({ level }) => p.setFogLevel(String(level).toUpperCase() as FogLevel),
    },
    {
      id: 'language',
      words: ['language'],
      summary: 'Code Kitchen in this language',
      group: 'page',
      args: [
        {
          name: 'language',
          kind: 'choice',
          choices: () => CODE_LANGUAGES.map((value) => ({ value })),
        },
      ],
      run: ({ language }) => p.setLanguage(language as CodeLanguage),
    },
    {
      id: 'difficulty',
      words: ['difficulty'],
      summary: 'How hard the passages are',
      group: 'page',
      args: [
        {
          name: 'level',
          kind: 'choice',
          choices: () => [
            { value: 'any' },
            ...DIFFICULTY_LEVELS.map((n) => ({ value: String(n) })),
          ],
        },
      ],
      run: ({ level }) => p.setDifficulty(level === 'any' ? null : Number(level)),
    },
    {
      id: 'guide',
      words: ['guide'],
      summary: 'The finger guide under the text',
      group: 'page',
      args: [{ name: 'guide', kind: 'choice', choices: () => [{ value: 'on' }, { value: 'off' }] }],
      run: ({ guide }) => {
        p.setGuide(guide === 'on');
        return { message: guide === 'on' ? 'Finger guide on.' : 'Finger guide off.' };
      },
    },
  ];
}

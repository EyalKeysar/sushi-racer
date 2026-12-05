import {
  CODE_LANGUAGES,
  FOG_LEVELS,
  PRIVATE_MIN_TO_START,
  type CodeLanguage,
  type FogLevel,
  type RaceRules,
} from '@sushi/shared';
import { action } from '../../commands/page';
import type { Command } from '../../commands/types';
import { useCommands } from '../../commands/useCommands';
import { rulesLine } from '../../lib/rules';
import { TableRules } from './TableRules';
import { Button } from '../ui/Button';

export interface HostControlsProps {
  racerCount: number;
  maxRacers: number;
  isHost: boolean;
  rules: RaceRules;
  onRulesChange: (rules: RaceRules) => void;
  onAddBot: () => void;
  onStart: () => void;
}

const FOGS = FOG_LEVELS.map((l) => l.toLowerCase());
const VALUES = ['on', 'off', ...FOGS, ...CODE_LANGUAGES];

/** `rules sudden on`, `rules fog whiteout`, `rules code python`, or off for each */
export function ruleChange(rules: RaceRules, rule: string, value: string): RaceRules | string {
  if (rule === 'sudden') {
    if (value !== 'on' && value !== 'off') return 'Sudden Death is on or off.';
    return { ...rules, suddenDeath: value === 'on' };
  }
  if (rule === 'fog') {
    if (value !== 'off' && !FOGS.includes(value)) return `Fog is off, ${FOGS.join(', ')}.`;
    return { ...rules, fog: value === 'off' ? null : (value.toUpperCase() as FogLevel) };
  }
  if (value !== 'off' && !CODE_LANGUAGES.some((l) => l === value)) {
    return `Code Kitchen is off, ${CODE_LANGUAGES.join(', ')}.`;
  }
  return { ...rules, language: value === 'off' ? null : (value as CodeLanguage) };
}

function hostCommands(props: HostControlsProps, tooFew: boolean): Command[] {
  const { rules, onRulesChange } = props;
  return [
    action(['start'], 'Start the race', () => {
      if (tooFew) throw new Error(`Need at least ${PRIVATE_MIN_TO_START} racers.`);
      props.onStart();
    }),
    action(['bot'], 'Add a bot', () => {
      if (props.racerCount >= props.maxRacers) throw new Error('The table is full.');
      props.onAddBot();
    }),
    {
      id: 'rules',
      words: ['rules'],
      summary: 'Sudden Death, Fog of Rice or Code Kitchen for this table',
      group: 'page',
      args: [
        {
          name: 'rule',
          kind: 'choice',
          choices: () => [{ value: 'sudden' }, { value: 'fog' }, { value: 'code' }],
        },
        { name: 'value', kind: 'choice', choices: () => VALUES.map((value) => ({ value })) },
      ],
      run: ({ rule, value }) => {
        const next = ruleChange(rules, String(rule), String(value));
        if (typeof next === 'string') return { error: next };
        onRulesChange(next);
      },
    },
  ];
}

/** DESIGN §4.7 – racer count and table rules, plus the host’s controls. */
export function HostControls({
  racerCount,
  maxRacers,
  isHost,
  rules,
  onRulesChange,
  onAddBot,
  onStart,
}: HostControlsProps) {
  const tooFew = racerCount < PRIVATE_MIN_TO_START;
  useCommands(
    isHost
      ? hostCommands(
          { racerCount, maxRacers, isHost, rules, onRulesChange, onAddBot, onStart },
          tooFew,
        )
      : [],
  );
  const line = rulesLine(rules);
  return (
    <div className="flex flex-wrap items-center gap-3">
      <h2 className="mr-auto font-display text-xl font-semibold">
        Racers ({racerCount}/{maxRacers})
      </h2>
      {isHost && (
        <>
          <Button variant="secondary" onClick={onAddBot} disabled={racerCount >= maxRacers}>
            Add bot
          </Button>
          <Button
            onClick={onStart}
            disabled={tooFew}
            title={tooFew ? `Need at least ${PRIVATE_MIN_TO_START} racers` : undefined}
          >
            Start race
          </Button>
        </>
      )}
      {isHost ? (
        <TableRules rules={rules} onChange={onRulesChange} />
      ) : line ? (
        <p className="w-full text-sm font-medium">{line}</p>
      ) : null}
    </div>
  );
}

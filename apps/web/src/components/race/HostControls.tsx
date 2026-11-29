import { PRIVATE_MIN_TO_START, type RaceRules } from '@sushi/shared';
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

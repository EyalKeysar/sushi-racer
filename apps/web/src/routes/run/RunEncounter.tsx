import type { Encounter } from '@sushi/shared';
import { BossEncounter } from '../../components/run/BossEncounter';
import { DefenseEncounter } from '../../components/run/DefenseEncounter';
import { TypedEncounter } from '../../components/run/TypedEncounter';
import type { RunResult } from '../../hooks/useRun';

export interface RunEncounterProps {
  encounter: Encounter;
  onDone: (result: RunResult) => void;
  countdownMs?: number;
}

/** The node being played. */
export function RunEncounter({ encounter, onDone, countdownMs }: RunEncounterProps) {
  if (encounter.kind === 'BOSS') {
    return <BossEncounter encounter={encounter} onDone={onDone} countdownMs={countdownMs} />;
  }
  if (encounter.kind === 'DEFENSE') {
    return <DefenseEncounter encounter={encounter} onDone={onDone} />;
  }
  return <TypedEncounter encounter={encounter} onDone={onDone} countdownMs={countdownMs} />;
}

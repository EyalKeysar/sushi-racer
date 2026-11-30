import { useEffect, useRef } from 'react';
import type { Encounter } from '@sushi/shared';
import { useDefense } from '../../hooks/useDefense';
import type { RunResult } from '../../hooks/useRun';
import { DefensePlay } from '../defense/DefensePlay';
import { LAYOUT_IDS } from '../defense/maps';

export interface DefenseEncounterProps {
  encounter: Extract<Encounter, { kind: 'DEFENSE' }>;
  onDone: (result: RunResult) => void;
}

/** A Belt Defense node: a few waves, with enough hearts left at the end. */
export function DefenseEncounter({ encounter, onDone }: DefenseEncounterProps) {
  const defense = useDefense({
    seed: encounter.seed,
    rating: encounter.goalWpm,
    firstWave: encounter.firstWave,
    extraHearts: encounter.extraHearts,
    waves: encounter.waves,
  });
  const { game, done, targets } = defense;
  const reported = useRef(false);

  useEffect(() => {
    if (!done || reported.current) return;
    reported.current = true;
    onDone({
      won: game.phase !== 'OVER' && game.hearts >= encounter.heartsNeeded,
      mistakes: targets.totalKeystrokes - targets.correctKeystrokes,
    });
  }, [done, game, targets, encounter.heartsNeeded, onDone]);

  const layout = LAYOUT_IDS[encounter.seed % LAYOUT_IDS.length] ?? 'zigzag';
  return (
    <div className="flex flex-col gap-4">
      <p className="font-medium">
        Get through {encounter.waves} waves with at least {encounter.heartsNeeded} hearts left.
      </p>
      <DefensePlay defense={defense} layout={layout} />
    </div>
  );
}

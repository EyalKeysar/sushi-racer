import { useEffect, useRef, useState } from 'react';
import type { Encounter } from '@sushi/shared';
import { useBossFight } from '../../hooks/useBossFight';
import type { RunResult } from '../../hooks/useRun';
import { BossPlay } from '../boss/BossPlay';

export interface BossEncounterProps {
  encounter: Extract<Encounter, { kind: 'BOSS' }>;
  onDone: (result: RunResult) => void;
  countdownMs?: number;
}

/** A boss node: the same fight as the Weakness Boss, sized by the run. */
export function BossEncounter({ encounter, onDone, countdownMs }: BossEncounterProps) {
  const [setup] = useState(() => ({
    seed: encounter.seed,
    rating: encounter.goalWpm,
    items: encounter.items,
    hpMult: encounter.hpMult,
    shieldMult: encounter.shieldMult,
  }));
  const game = useBossFight(countdownMs, setup);
  const { stage, boss, engine } = game;
  const reported = useRef(false);
  const { totalKeystrokes, correctKeystrokes } = engine.state;

  useEffect(() => {
    if (stage !== 'over' || !boss || reported.current) return;
    reported.current = true;
    onDone({ won: boss.status === 'WON', mistakes: totalKeystrokes - correctKeystrokes });
  }, [stage, boss, totalKeystrokes, correctKeystrokes, onDone]);

  return (
    <div className="flex flex-col gap-4">
      <BossPlay game={game} canStart />
    </div>
  );
}

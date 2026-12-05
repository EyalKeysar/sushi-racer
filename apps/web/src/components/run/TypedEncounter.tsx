import { useCallback, useEffect, useRef, useState } from 'react';
import { DEFAULT_SUSHI, fogLimitMs, type Encounter, type PassageDTO } from '@sushi/shared';
import { useIdentity } from '../../context/IdentityContext';
import { useElapsed } from '../../hooks/useElapsed';
import { useSaveHistory } from '../../hooks/useSaveHistory';
import { useSoloRun } from '../../hooks/useSoloRun';
import type { RunResult } from '../../hooks/useRun';
import { apiGet } from '../../lib/api';
import { SoloStage } from '../session/SoloStage';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Spinner } from '../ui/Spinner';

export type TypedKind = Extract<Encounter, { kind: 'RACE' | 'ELITE' | 'FOG' | 'SUDDEN' }>;

export interface TypedEncounterProps {
  encounter: TypedKind;
  onDone: (result: RunResult) => void;
  countdownMs?: number;
}

/** how long you have for a text of this length, if the node has a limit */
function limitFor(encounter: TypedKind, length: number): number | null {
  if (encounter.kind === 'SUDDEN') return null;
  if (encounter.kind === 'FOG') return fogLimitMs(length, encounter.goalWpm);
  // a race: until the pacer reaches the counter
  return (length / (encounter.goalWpm * 5)) * 60_000;
}

function rule(encounter: TypedKind): string {
  const speed = Math.round(encounter.goalWpm);
  if (encounter.kind === 'SUDDEN') {
    return encounter.forgive
      ? 'Finish the text. Your first mistake is forgiven; the second ends it.'
      : 'Finish the text. One mistake ends it.';
  }
  if (encounter.kind === 'FOG') return `Finish through the fog in time (about ${speed} WPM).`;
  return `Beat the pacer, who types at ${speed} WPM.`;
}

/** A node you type through: against a pacer, a clock, or your own mistakes. */
export function TypedEncounter({ encounter, onDone, countdownMs = 3000 }: TypedEncounterProps) {
  const { identity } = useIdentity();
  const solo = useSoloRun({ countdownMs, pausable: true });
  const { phase, engine, start, fail, result } = solo;
  const [error, setError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const elapsed = useElapsed(solo.perfGo, phase === 'racing');
  const length = engine.state.text.length;
  const limit = loaded ? limitFor(encounter, length) : null;
  const paced = encounter.kind === 'RACE' || encounter.kind === 'ELITE';
  const over = phase === 'finished' || phase === 'failed';

  const requested = useRef(false);
  const load = useCallback(() => {
    setError(null);
    apiGet<{ passage: PassageDTO }>('/api/passages/random?kind=prose')
      .then(({ passage }) => {
        setLoaded(true);
        start(passage.text);
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Could not load a passage'));
  }, [start]);
  useEffect(() => {
    if (requested.current) return;
    requested.current = true;
    load();
  }, [load]);

  // out of time
  useEffect(() => {
    if (phase === 'racing' && limit !== null && elapsed >= limit) fail();
  }, [phase, limit, elapsed, fail]);

  // sudden death: every new mistake counts, one of them perhaps forgiven
  const mistakesMade = useRef(0);
  const { hasError } = engine;
  const [warned, setWarned] = useState(false);
  useEffect(() => {
    if (encounter.kind !== 'SUDDEN' || phase !== 'racing' || !hasError) return;
    mistakesMade.current += 1;
    if (mistakesMade.current > (encounter.forgive ? 1 : 0)) fail();
    else setWarned(true);
  }, [encounter, phase, hasError, fail]);

  useSaveHistory(engine, over, solo.goAt);

  const reported = useRef(false);
  const { totalKeystrokes, correctKeystrokes } = engine.state;
  useEffect(() => {
    if (!over || reported.current) return;
    reported.current = true;
    const inTime = limit === null || (result !== null && result.durationMs <= limit);
    onDone({
      won: phase === 'finished' && inTime,
      mistakes: totalKeystrokes - correctKeystrokes,
    });
  }, [over, phase, result, limit, totalKeystrokes, correctKeystrokes, onDone]);

  if (error) {
    return (
      <Card role="alert" className="flex flex-wrap items-center gap-4">
        <p>{error}</p>
        <Button onClick={load}>Try again</Button>
      </Card>
    );
  }
  if (!loaded) {
    return (
      <Card className="flex items-center gap-3 text-muted">
        <Spinner /> Rolling a fresh passage…
      </Card>
    );
  }
  const pacerChars = limit === null ? 0 : Math.min(length, (elapsed / limit) * length);
  return (
    <div className="flex flex-col gap-4">
      <p className="font-medium">{rule(encounter)}</p>
      {warned && (
        <p role="status" className="text-error">
          Forgiven. One more mistake ends it.
        </p>
      )}
      {encounter.kind === 'FOG' && limit !== null && (
        <p className="font-mono tabular-nums" aria-label="Time left">
          {Math.max(0, Math.ceil((limit - elapsed) / 1000))} s
        </p>
      )}
      <SoloStage
        run={solo}
        racer={{
          displayName: identity?.displayName ?? 'You',
          sushi: identity?.sushi ?? DEFAULT_SUSHI,
          cosmetics: identity?.cosmetics,
          eliminated: encounter.kind === 'SUDDEN',
        }}
        placeholder={phase === 'countdown' ? 'Get ready…' : undefined}
        fog={'fog' in encounter ? encounter.fog : null}
        pacerChars={paced ? pacerChars : undefined}
      />
    </div>
  );
}

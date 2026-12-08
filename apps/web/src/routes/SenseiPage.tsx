import { useCallback } from 'react';
import { buildDrill, DRILL_MS, placementText, WORDS, type Rng } from '@sushi/shared';
import { action, quitCommand } from '../commands/page';
import type { Command } from '../commands/types';
import { useCommands } from '../commands/useCommands';
import { SpectatorBanner } from '../components/layout/SpectatorBanner';
import { Drill } from '../components/sensei/Drill';
import { SenseiAvatar, type SenseiMood } from '../components/sensei/SenseiAvatar';
import { DrillComparison, WeaknessReport } from '../components/sensei/WeaknessReport';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Spinner } from '../components/ui/Spinner';
import { FingerHistory } from '../components/xray/FingerReport';
import { useDojo, type DojoStage } from '../hooks/useDojo';
import type { TypingEngine } from '../hooks/useTypingEngine';
import { useSpectatorDevice } from '../hooks/useSpectatorDevice';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

const PLACEMENT_MS = 120_000;

/** what Sensei says, and how */
function speech(stage: DojoStage): { mood: SenseiMood; line: string } {
  switch (stage.name) {
    case 'placement':
      return { mood: 'watching', line: 'Do not hurry for me. Type as you always do.' };
    case 'report':
      if (stage.needed) {
        return { mood: 'calm', line: 'First I watch. Two minutes of your usual typing.' };
      }
      return stage.weak.length
        ? { mood: 'watching', line: 'These are the grains that stick to your fingers.' }
        : { mood: 'proud', line: 'I have nothing to scold you about. Keep your hands warm.' };
    case 'drill':
      return { mood: 'watching', line: 'Slow is smooth. Smooth is fast.' };
    case 'done':
      return { mood: 'proud', line: 'Better than a minute ago. Come back tomorrow.' };
    default:
      return { mood: 'calm', line: 'Sit. Breathe. Show me your hands.' };
  }
}

/** /sensei – the coach. */
/** start a placement or a drill, stop one, or go back to the report */
function senseiCommands(dojo: ReturnType<typeof useDojo>, spectator: boolean): Command[] {
  const stage: DojoStage = dojo.stage;
  if (stage.name === 'placement' || stage.name === 'drill') {
    return [action(['quit'], 'Stop and go back to the report', () => dojo.study())];
  }
  if (stage.name === 'done') {
    return [action(['again'], 'Back to the report', () => dojo.study()), quitCommand];
  }
  if (stage.name !== 'report' || spectator) return [quitCommand];
  const start = stage.needed
    ? action(['start'], 'Start the placement', dojo.startPlacement)
    : action(['start'], 'Start a one-minute drill', () => dojo.startDrill(stage.weak));
  return [start, quitCommand];
}

export function SenseiPage({ countdownMs }: { countdownMs?: number }) {
  useDocumentTitle("Sensei's Dojo");
  const spectator = useSpectatorDevice();
  const dojo = useDojo();
  const { stage, finishPlacement, finishDrill } = dojo;
  const { mood, line } = speech(stage);
  useCommands(senseiCommands(dojo, spectator));

  const targets = stage.name === 'drill' ? stage.targets : null;
  const endDrill = useCallback(
    (engine: TypingEngine) => {
      if (targets) void finishDrill(targets, engine);
    },
    [targets, finishDrill],
  );

  return (
    <div className="flex flex-col gap-6">
      {spectator && <SpectatorBanner />}
      <div className="flex flex-wrap items-center gap-4">
        <h1 tabIndex={-1} className="font-display text-[1.75rem] leading-9 font-semibold">
          Sensei&apos;s Dojo
        </h1>
        {dojo.lessons !== null && (
          <p className="ml-auto text-muted">
            {dojo.lessons} {dojo.lessons === 1 ? 'lesson' : 'lessons'} completed
          </p>
        )}
      </div>
      <div className="flex items-center gap-4">
        <SenseiAvatar mood={mood} />
        <p className="font-display text-lg" aria-live="polite">
          {line}
        </p>
      </div>

      {stage.name === 'loading' && (
        <Card className="flex items-center gap-3 text-muted">
          <Spinner /> Sensei is reading your history…
        </Card>
      )}
      {stage.name === 'error' && (
        <Card role="alert" className="flex flex-wrap items-center gap-4">
          <p>{stage.message}</p>
          <Button onClick={() => void dojo.study()}>Try again</Button>
        </Card>
      )}
      {stage.name === 'report' &&
        (stage.needed ? (
          <Card className="flex flex-col items-start gap-3">
            <p>Sensei needs to see you type before giving advice.</p>
            {!spectator && <Button onClick={dojo.startPlacement}>Start the placement</Button>}
          </Card>
        ) : (
          <>
            <WeaknessReport weak={stage.weak} />
            {!spectator && (
              <Button className="self-start" onClick={() => dojo.startDrill(stage.weak)}>
                Start a one-minute drill
              </Button>
            )}
            <FingerHistory items={dojo.history} />
          </>
        ))}
      {stage.name === 'placement' && (
        <Drill
          title="Placement"
          durationMs={PLACEMENT_MS}
          countdownMs={countdownMs}
          write={(rng: Rng, chars: number) => placementText(rng, WORDS, chars)}
          onDone={(engine) => void finishPlacement(engine)}
          onQuit={() => void dojo.study()}
        />
      )}
      {stage.name === 'drill' && (
        <Drill
          title={`Drill: ${stage.targets.join(', ')}`}
          durationMs={DRILL_MS}
          countdownMs={countdownMs}
          write={(rng: Rng, chars: number) => buildDrill(rng, stage.targets, WORDS, chars)}
          onDone={endDrill}
          onQuit={() => void dojo.study()}
        />
      )}
      {stage.name === 'done' && (
        <>
          <Card>
            <p className="font-medium">Drill complete: {stage.speed} WPM.</p>
          </Card>
          <DrillComparison targets={stage.targets} before={dojo.history} after={stage.after} />
          <Button className="self-start" onClick={() => void dojo.study()}>
            Back to the report
          </Button>
        </>
      )}
    </div>
  );
}

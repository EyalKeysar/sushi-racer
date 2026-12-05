import { useEffect, useRef } from 'react';
import { useCountdown } from '../../hooks/useCountdown';
import { useTimedDrill, type TimedDrillOptions } from '../../hooks/useTimedDrill';
import type { TypingEngine } from '../../hooks/useTypingEngine';
import { formatDuration } from '../../lib/format';
import { CountdownOverlay } from '../race/CountdownOverlay';
import { PassageText } from '../race/PassageText';
import { TypingInput } from '../race/TypingInput';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { PausedOverlay } from '../ui/PausedOverlay';
import { FingerGuide, FingerGuideToggle, useFingerGuide } from '../xray/FingerGuide';

export interface DrillProps extends TimedDrillOptions {
  title: string;
  /** called once, when the time is up */
  onDone: (engine: TypingEngine) => void;
  onQuit: () => void;
}

/** One timed drill: countdown, a growing text and the clock. */
export function Drill({ title, onDone, onQuit, ...options }: DrillProps) {
  const drill = useTimedDrill(options);
  const { engine, phase } = drill;
  const msLeft = useCountdown(phase === 'countdown' ? drill.goAt : null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [guide, setGuide] = useFingerGuide();
  const reported = useRef(false);

  useEffect(() => {
    if (phase === 'running') inputRef.current?.focus();
    if (phase === 'done' && !reported.current) {
      reported.current = true;
      onDone(engine);
    }
  }, [phase, engine, onDone]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-4">
        <h2 className="mr-auto font-display text-xl font-semibold">{title}</h2>
        <span className="font-mono text-lg tabular-nums" aria-label="Time left">
          {formatDuration(Math.ceil(drill.remainingMs / 1000) * 1000)}
        </span>
        <FingerGuideToggle on={guide} onChange={setGuide} />
        <Button variant="secondary" onClick={onQuit}>
          Stop
        </Button>
      </div>
      <Card className="relative flex min-h-48 flex-col gap-4">
        <PassageText
          text={engine.state.text}
          committed={engine.state.committed}
          input={engine.state.input}
          locked={phase !== 'running'}
        />
        <TypingInput
          ref={inputRef}
          state={engine.state}
          hasError={engine.hasError}
          locked={phase !== 'running'}
          onAction={engine.dispatch}
          placeholder={phase === 'countdown' ? 'Get ready…' : undefined}
        />
        {phase === 'countdown' && <CountdownOverlay msLeft={msLeft} />}
        {phase === 'paused' && <PausedOverlay />}
      </Card>
      {guide && <FingerGuide next={engine.state.text[engine.progressChars]} />}
    </div>
  );
}

import { useEffect, useMemo, useState } from 'react';
import { fingersFor, indentMask } from '@sushi/shared';
import { useReducedMotion } from '../../hooks/useMediaQuery';
import { keyFor, type TypingRecording } from '../../lib/typingAnalysis';
import { Button } from '../ui/Button';
import { Tabs } from '../ui/Tabs';
import { Hands } from './Hands';

type Speed = '0.5' | '1' | '2';
const SPEEDS: { value: Speed; label: string }[] = [
  { value: '0.5', label: '0.5×' },
  { value: '1', label: '1×' },
  { value: '2', label: '2×' },
];
/** a pause while typing is not replayed at full length */
const MAX_STEP_MS = 1500;
const CONTEXT = 18;

const shown = (char: string) => (char === ' ' ? 'space' : char === '\n' ? 'Enter' : char);

/** Plays the text back at the pace it was typed, lighting each finger. */
export function FingerReplay({ text, recording }: { text: string; recording: TypingRecording }) {
  // the typed characters and when each was reached
  const steps = useMemo(() => {
    const indent = indentMask(text);
    return recording.reachedAt.flatMap((at, i) =>
      indent[i] || i >= text.length ? [] : [{ i, at }],
    );
  }, [text, recording]);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<Speed>('1');
  const reduced = useReducedMotion();

  const step = steps[index];
  const nextAt = steps[index + 1]?.at;

  useEffect(() => {
    if (!playing || reduced || !step) return;
    if (nextAt === undefined) {
      setPlaying(false);
      return;
    }
    const real = nextAt - step.at;
    const ms = (Number.isFinite(real) ? Math.min(MAX_STEP_MS, real) : 200) / Number(speed);
    const t = setTimeout(() => setIndex((i) => i + 1), ms);
    return () => clearTimeout(t);
  }, [playing, reduced, step, nextAt, speed]);

  if (!step) return null;
  const char = text[step.i] ?? '';

  function play() {
    if (index >= steps.length - 1) setIndex(0);
    setPlaying(true);
  }

  return (
    <div className="flex flex-col items-center gap-3">
      <p className="font-mono text-lg whitespace-pre" aria-hidden="true">
        {text.slice(Math.max(0, step.i - CONTEXT), step.i).replace(/\n/g, '⏎')}
        <span className="rounded-sm bg-primary text-on-primary">{char === '\n' ? '⏎' : char}</span>
        {text.slice(step.i + 1, step.i + CONTEXT).replace(/\n/g, '⏎')}
      </p>
      <p className="text-sm text-muted" aria-live={playing ? 'off' : 'polite'}>
        Character {index + 1} of {steps.length}: {shown(char)}
      </p>
      <Hands active={fingersFor(char, keyFor)} />
      <div className="flex flex-wrap items-center justify-center gap-3">
        {reduced ? (
          <>
            <Button variant="secondary" disabled={index === 0} onClick={() => setIndex(index - 1)}>
              Previous
            </Button>
            <Button
              variant="secondary"
              disabled={index >= steps.length - 1}
              onClick={() => setIndex(index + 1)}
            >
              Next
            </Button>
          </>
        ) : (
          <>
            <Button variant="secondary" onClick={playing ? () => setPlaying(false) : play}>
              {playing ? 'Pause' : 'Play'}
            </Button>
            <Tabs label="Replay speed" options={SPEEDS} value={speed} onChange={setSpeed} />
          </>
        )}
      </div>
    </div>
  );
}

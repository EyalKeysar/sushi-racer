import { useCallback, useEffect, useRef, useState } from 'react';
import { mulberry32, PRACTICE_COUNTDOWN_MS, TEXT_REFILL_BELOW, type Rng } from '@sushi/shared';
import { usePauseSignal } from './usePauseSignal';
import { useTypingEngine } from './useTypingEngine';

const CHUNK_CHARS = 300;
const TICK_MS = 100;

export interface TimedDrillOptions {
  durationMs: number;
  /** writes at least `minChars` more text */
  write: (rng: Rng, minChars: number) => string;
  countdownMs?: number;
}

/** Typing against the clock over text that grows as you go. Starts when mounted. */
export function useTimedDrill({
  durationMs,
  write,
  countdownMs = PRACTICE_COUNTDOWN_MS,
}: TimedDrillOptions) {
  const [phase, setPhase] = useState<'countdown' | 'running' | 'paused' | 'done'>('countdown');
  const [perfGo, setPerfGo] = useState<number | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [goAt, setGoAt] = useState(() => Date.now() + countdownMs);
  /** ms already typed when a pause began; the clock carries on from here */
  const carried = useRef(0);
  const writeRef = useRef(write);
  writeRef.current = write;
  const [rng] = useState(() => mulberry32(Math.floor(Math.random() * 2 ** 32)));
  const [first] = useState(() => write(rng, CHUNK_CHARS));
  const engine = useTypingEngine(first, { locked: phase !== 'running', perfGo });

  const { append, progressChars } = engine;
  const remaining = engine.state.text.length - progressChars;
  const more = useCallback(() => append(writeRef.current(rng, CHUNK_CHARS)), [append, rng]);
  useEffect(() => {
    if (remaining < TEXT_REFILL_BELOW) more();
  }, [remaining, more]);

  useEffect(() => {
    if (phase !== 'countdown') return;
    const t = setTimeout(
      () => {
        setPerfGo(performance.now() - carried.current);
        setPhase('running');
      },
      Math.max(0, goAt - Date.now()),
    );
    return () => clearTimeout(t);
  }, [phase, goAt]);

  useEffect(() => {
    if (phase !== 'running' || perfGo === null) return;
    const t = setInterval(() => {
      const now = performance.now() - perfGo;
      setElapsed(Math.min(durationMs, now));
      if (now >= durationMs) setPhase('done');
    }, TICK_MS);
    return () => clearInterval(t);
  }, [phase, perfGo, durationMs]);

  // a hidden tab or the command line stops the clock; coming back counts down again
  const pause = usePauseSignal();
  useEffect(() => {
    if (pause && (phase === 'countdown' || phase === 'running')) {
      if (phase === 'running' && perfGo !== null) carried.current = performance.now() - perfGo;
      setPhase('paused');
    } else if (!pause && phase === 'paused') {
      setGoAt(Date.now() + countdownMs);
      setPhase('countdown');
    }
  }, [pause, phase, perfGo, countdownMs]);

  return { phase, goAt, elapsed, remainingMs: durationMs - elapsed, engine };
}

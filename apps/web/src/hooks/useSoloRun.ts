import { useCallback, useEffect, useRef, useState } from 'react';
import { accuracy, typedLength, wpm, type EngineState } from '@sushi/shared';
import { useTypingEngine, type TypingEngine } from './useTypingEngine';

export type SoloPhase = 'idle' | 'countdown' | 'racing' | 'finished' | 'failed';

export interface SoloResult {
  wpm: number;
  accuracy: number;
  durationMs: number;
}

export interface SoloRun {
  phase: SoloPhase;
  /** local Date.now() of GO */
  goAt: number | null;
  perfGo: number | null;
  engine: TypingEngine;
  result: SoloResult | null;
  /** reset the engine and start the countdown */
  start(text: string): void;
  /** racing → failed; the input locks */
  fail(): void;
  /** back to idle; timers cleared */
  stop(): void;
}

export interface SoloRunOptions {
  countdownMs: number;
  /** called once per run, at the finishing keystroke */
  onFinish?: (result: SoloResult, state: EngineState) => void;
}

/** One typist, one text: countdown, typing and the finish (ARCH §15.4). */
export function useSoloRun({ countdownMs, onFinish }: SoloRunOptions): SoloRun {
  const [phase, setPhase] = useState<SoloPhase>('idle');
  const [text, setText] = useState('');
  const [goAt, setGoAt] = useState<number | null>(null);
  const [perfGo, setPerfGo] = useState<number | null>(null);
  const [result, setResult] = useState<SoloResult | null>(null);
  const engine = useTypingEngine(text, { locked: phase !== 'racing', perfGo });
  const resetEngine = engine.reset;
  const goTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reported = useRef(false);
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;

  const clearGoTimer = useCallback(() => {
    if (goTimer.current) clearTimeout(goTimer.current);
    goTimer.current = null;
  }, []);

  useEffect(() => clearGoTimer, [clearGoTimer]);

  const start = useCallback(
    (nextText: string) => {
      clearGoTimer();
      reported.current = false;
      setText(nextText);
      resetEngine(nextText);
      setResult(null);
      setPerfGo(null);
      setGoAt(Date.now() + countdownMs);
      setPhase('countdown');
      goTimer.current = setTimeout(() => {
        setPerfGo(performance.now());
        setPhase('racing');
      }, countdownMs);
    },
    [countdownMs, clearGoTimer, resetEngine],
  );

  const fail = useCallback(() => {
    setPhase((p) => (p === 'racing' ? 'failed' : p));
  }, []);

  const stop = useCallback(() => {
    clearGoTimer();
    setResult(null);
    setGoAt(null);
    setPerfGo(null);
    setPhase('idle');
  }, [clearGoTimer]);

  // finish detection
  const { state, finishedAtMs } = engine;
  useEffect(() => {
    if (phase !== 'racing' || !state.finished || finishedAtMs === null || reported.current) return;
    reported.current = true;
    const durationMs = Math.max(1, finishedAtMs);
    const next: SoloResult = {
      wpm: wpm(typedLength(state.text, state.text.length), durationMs),
      accuracy: accuracy(state.correctKeystrokes, state.totalKeystrokes),
      durationMs,
    };
    setResult(next);
    setPhase('finished');
    onFinishRef.current?.(next, state);
  }, [phase, state, finishedAtMs]);

  return { phase, goAt, perfGo, engine, result, start, fail, stop };
}

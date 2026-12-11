import { useCallback, useEffect, useRef, useState } from 'react';
import { accuracy, typedLength, wpm, type EngineState } from '@sushi/shared';
import { usePauseSignal } from './usePauseSignal';
import { useTypingEngine, type TypingEngine } from './useTypingEngine';

/** `paused`: only for a pausable run, while the tab is hidden or the command line is open */
export type SoloPhase = 'idle' | 'countdown' | 'racing' | 'paused' | 'finished' | 'failed';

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
  /** stops for a hidden tab or the command line, then counts down again (not the daily try) */
  pausable?: boolean;
}

/** One typist, one text: countdown, typing and the finish (ARCH §15.4). */
export function useSoloRun({ countdownMs, onFinish, pausable = false }: SoloRunOptions): SoloRun {
  const [phase, setPhase] = useState<SoloPhase>('idle');
  const [text, setText] = useState('');
  const [goAt, setGoAt] = useState<number | null>(null);
  const [perfGo, setPerfGo] = useState<number | null>(null);
  const [result, setResult] = useState<SoloResult | null>(null);
  const engine = useTypingEngine(text, { locked: phase !== 'racing', perfGo });
  const resetEngine = engine.reset;
  const goTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reported = useRef(false);
  /** ms already typed when a pause began; the clock carries on from here */
  const carried = useRef(0);
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;

  const clearGoTimer = useCallback(() => {
    if (goTimer.current) clearTimeout(goTimer.current);
    goTimer.current = null;
  }, []);

  /** false once unmounted: a passage that arrives later must not start a countdown */
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      clearGoTimer();
    };
  }, [clearGoTimer]);

  const goIn = useCallback(
    (ms: number) => {
      clearGoTimer();
      if (!mounted.current) return;
      goTimer.current = setTimeout(() => {
        setPerfGo(performance.now() - carried.current);
        setPhase('racing');
      }, ms);
    },
    [clearGoTimer],
  );

  const start = useCallback(
    (nextText: string) => {
      reported.current = false;
      carried.current = 0;
      setText(nextText);
      resetEngine(nextText);
      setResult(null);
      setPerfGo(null);
      setGoAt(Date.now() + countdownMs);
      setPhase('countdown');
      goIn(countdownMs);
    },
    [countdownMs, goIn, resetEngine],
  );

  // the paused time never reaches the clock: GO moves on by it
  const pause = usePauseSignal() && pausable;
  useEffect(() => {
    if (pause && (phase === 'countdown' || phase === 'racing')) {
      clearGoTimer();
      if (phase === 'racing' && perfGo !== null) carried.current = performance.now() - perfGo;
      setPhase('paused');
    } else if (!pause && phase === 'paused') {
      setGoAt(Date.now() + countdownMs);
      setPhase('countdown');
      goIn(countdownMs);
    }
  }, [pause, phase, perfGo, countdownMs, clearGoTimer, goIn]);

  const fail = useCallback(() => {
    setPhase((p) => (p === 'racing' || p === 'paused' ? 'failed' : p));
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

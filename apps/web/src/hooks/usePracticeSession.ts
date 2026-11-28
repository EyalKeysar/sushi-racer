import { useCallback, useEffect, useRef, useState } from 'react';
import {
  accuracy,
  PRACTICE_COUNTDOWN_MS,
  RECENT_PASSAGES_TO_AVOID,
  wpm,
  type PassageDTO,
} from '@sushi/shared';
import { apiGet, apiPost } from '../lib/api';
import { useTypingEngine, type TypingEngine } from './useTypingEngine';

export type PracticePhase = 'loading' | 'countdown' | 'racing' | 'finished' | 'error';

export interface PracticeResult {
  wpm: number;
  accuracy: number;
  durationMs: number;
}

export type SaveStatus =
  { state: 'idle' | 'saving' | 'saved' } | { state: 'error'; message: string };

export interface PracticeSession {
  phase: PracticePhase;
  passage: PassageDTO | null;
  error: string | null;
  /** local Date.now() timestamp of GO */
  goAt: number | null;
  perfGo: number | null;
  engine: TypingEngine;
  result: PracticeResult | null;
  saveStatus: SaveStatus;
  newText: () => void;
  retry: () => void;
}

const RECENT_KEY = 'sr.recentPassages';

function recentIds(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]') as unknown;
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function rememberPassage(id: string) {
  const next = [id, ...recentIds().filter((x) => x !== id)].slice(0, RECENT_PASSAGES_TO_AVOID);
  localStorage.setItem(RECENT_KEY, JSON.stringify(next));
}

/** ARCH §15.4 – client-side practice race. */
export function usePracticeSession(countdownMs = PRACTICE_COUNTDOWN_MS): PracticeSession {
  const [phase, setPhase] = useState<PracticePhase>('loading');
  const [passage, setPassage] = useState<PassageDTO | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [goAt, setGoAt] = useState<number | null>(null);
  const [perfGo, setPerfGo] = useState<number | null>(null);
  const [result, setResult] = useState<PracticeResult | null>(null);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>({ state: 'idle' });
  const engine = useTypingEngine(passage?.text ?? '', {
    locked: phase !== 'racing',
    perfGo,
  });
  const goTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const loadSeq = useRef(0);

  const startCountdown = useCallback(
    (p: PassageDTO) => {
      if (goTimer.current) clearTimeout(goTimer.current);
      engine.reset(p.text);
      setResult(null);
      setPerfGo(null);
      const at = Date.now() + countdownMs;
      setGoAt(at);
      setPhase('countdown');
      goTimer.current = setTimeout(() => {
        setPerfGo(performance.now());
        setPhase('racing');
      }, countdownMs);
    },
    // engine.reset is stable
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [countdownMs],
  );

  const load = useCallback(async () => {
    const seq = ++loadSeq.current;
    setPhase('loading');
    setError(null);
    try {
      const exclude = recentIds().join(',');
      const { passage: p } = await apiGet<{ passage: PassageDTO }>(
        `/api/passages/random${exclude ? `?exclude=${encodeURIComponent(exclude)}` : ''}`,
      );
      if (seq !== loadSeq.current) return;
      rememberPassage(p.id);
      setPassage(p);
      startCountdown(p);
    } catch (e) {
      if (seq !== loadSeq.current) return;
      setError(e instanceof Error ? e.message : 'Could not load a passage');
      setPhase('error');
    }
  }, [startCountdown]);

  useEffect(() => {
    void load();
    return () => {
      if (goTimer.current) clearTimeout(goTimer.current);
    };
  }, [load]);

  // finish detection
  useEffect(() => {
    if (phase !== 'racing' || !engine.state.finished || engine.finishedAtMs === null) return;
    const durationMs = Math.max(1, engine.finishedAtMs);
    setResult({
      wpm: wpm(engine.state.text.length, durationMs),
      accuracy: accuracy(engine.state.correctKeystrokes, engine.state.totalKeystrokes),
      durationMs,
    });
    setPhase('finished');
    if (passage) {
      setSaveStatus({ state: 'saving' });
      apiPost('/api/practice/results', {
        passageId: passage.id,
        durationMs: Math.max(1000, durationMs),
        totalKeystrokes: engine.state.totalKeystrokes,
        correctKeystrokes: engine.state.correctKeystrokes,
      })
        .then(() => setSaveStatus({ state: 'saved' }))
        .catch((e: unknown) =>
          setSaveStatus({
            state: 'error',
            message: e instanceof Error ? e.message : 'unknown error',
          }),
        );
    }
  }, [phase, engine.state, engine.finishedAtMs, passage]);

  const retry = useCallback(() => {
    if (passage) startCountdown(passage);
  }, [passage, startCountdown]);

  return {
    phase,
    passage,
    error,
    goAt,
    perfGo,
    engine,
    result,
    saveStatus,
    newText: () => void load(),
    retry,
  };
}

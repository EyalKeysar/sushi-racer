import { useCallback, useEffect, useRef, useState } from 'react';
import { PRACTICE_COUNTDOWN_MS, RECENT_PASSAGES_TO_AVOID, type PassageDTO } from '@sushi/shared';
import { apiGet, apiPost } from '../lib/api';
import { useSaveHistory } from './useSaveHistory';
import { useSoloRun, type SoloResult, type SoloRun } from './useSoloRun';
import type { TypingEngine } from './useTypingEngine';

export type PracticePhase =
  'loading' | 'countdown' | 'racing' | 'paused' | 'finished' | 'failed' | 'error';

export type PracticeResult = SoloResult;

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
  /** the typing run itself, for `SoloStage` */
  run: SoloRun;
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

/**
 * ARCH §15.4 – client-side practice race: passages and saving around a solo run. Changing
 * the rules (an `encodeRules` string) or the passage query (`difficulty=3`) starts a new text.
 */
export function usePracticeSession(
  countdownMs = PRACTICE_COUNTDOWN_MS,
  rules = '',
  passageQuery = '',
): PracticeSession {
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [passage, setPassage] = useState<PassageDTO | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>({ state: 'idle' });
  const loadSeq = useRef(0);

  const run = useSoloRun({
    countdownMs,
    pausable: true,
    onFinish: (result, state) => {
      if (!passage) return;
      setSaveStatus({ state: 'saving' });
      apiPost('/api/practice/results', {
        passageId: passage.id,
        durationMs: Math.max(1000, result.durationMs),
        totalKeystrokes: state.totalKeystrokes,
        correctKeystrokes: state.correctKeystrokes,
        rules,
      })
        .then(() => setSaveStatus({ state: 'saved' }))
        .catch((e: unknown) =>
          setSaveStatus({
            state: 'error',
            message: e instanceof Error ? e.message : 'unknown error',
          }),
        );
    },
  });
  const { start, stop } = run;
  useSaveHistory(run.engine, run.phase === 'finished' || run.phase === 'failed', run.goAt);
  const runPhase = useRef(run.phase);
  runPhase.current = run.phase;

  const load = useCallback(async () => {
    const seq = ++loadSeq.current;
    // a finished run keeps its time on screen while the next passage loads
    if (runPhase.current !== 'finished') stop();
    setLoadState('loading');
    setError(null);
    try {
      const exclude = recentIds().join(',');
      const query = [exclude && `exclude=${encodeURIComponent(exclude)}`, passageQuery]
        .filter(Boolean)
        .join('&');
      const { passage: p } = await apiGet<{ passage: PassageDTO }>(
        `/api/passages/random${query ? `?${query}` : ''}`,
      );
      if (seq !== loadSeq.current) return;
      rememberPassage(p.id);
      setPassage(p);
      setLoadState('ready');
      start(p.text);
    } catch (e) {
      if (seq !== loadSeq.current) return;
      setError(e instanceof Error ? e.message : 'Could not load a passage');
      setLoadState('error');
    }
  }, [start, stop, passageQuery]);

  useEffect(() => {
    void load();
  }, [load, rules]);

  const retry = useCallback(() => {
    if (passage) start(passage.text);
  }, [passage, start]);

  // a run is only idle while a passage loads
  const phase: PracticePhase =
    loadState !== 'ready' ? loadState : run.phase === 'idle' ? 'countdown' : run.phase;

  return {
    phase,
    passage,
    error,
    goAt: run.goAt,
    perfGo: run.perfGo,
    engine: run.engine,
    result: run.result,
    saveStatus,
    run,
    newText: () => void load(),
    retry,
  };
}

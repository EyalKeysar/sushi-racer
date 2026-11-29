import { useCallback, useEffect, useRef, useState } from 'react';
import {
  PRACTICE_COUNTDOWN_MS,
  type DailyFinishDTO,
  type DailyStartDTO,
  type PassageDTO,
} from '@sushi/shared';
import { apiPost } from '../lib/api';
import { useSaveHistory } from './useSaveHistory';
import { useSoloRun } from './useSoloRun';

export type DailySave =
  | { state: 'idle' | 'saving' }
  | { state: 'saved'; data: DailyFinishDTO }
  | { state: 'error'; message: string };

const message = (e: unknown) => (e instanceof Error ? e.message : 'unknown error');

/** Today's one attempt: start it, type it, save it. */
export function useDailyRun(countdownMs = PRACTICE_COUNTDOWN_MS) {
  const [passage, setPassage] = useState<PassageDTO | null>(null);
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);
  const [save, setSave] = useState<DailySave>({ state: 'idle' });
  const typed = useRef<object | null>(null);

  const send = useCallback(() => {
    if (!typed.current) return;
    setSave({ state: 'saving' });
    apiPost<DailyFinishDTO>('/api/daily/finish', typed.current)
      .then((data) => setSave({ state: 'saved', data }))
      .catch((e: unknown) => setSave({ state: 'error', message: message(e) }));
  }, []);

  const run = useSoloRun({
    countdownMs,
    onFinish: (result, state) => {
      typed.current = {
        durationMs: Math.max(1000, result.durationMs),
        totalKeystrokes: state.totalKeystrokes,
        correctKeystrokes: state.correctKeystrokes,
      };
      send();
    },
  });

  const { start: startRun } = run;
  useSaveHistory(run.engine, run.phase === 'finished', run.goAt);
  const start = useCallback(async () => {
    setStarting(true);
    setStartError(null);
    try {
      const { passage: p } = await apiPost<DailyStartDTO>('/api/daily/start');
      setPassage(p);
      startRun(p.text);
    } catch (e) {
      setStartError(message(e));
    } finally {
      setStarting(false);
    }
  }, [startRun]);

  // closing the tab mid-run uses up the attempt
  const typing = run.phase === 'countdown' || run.phase === 'racing';
  useEffect(() => {
    if (!typing) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [typing]);

  return { run, passage, starting, startError, start, save, retrySave: send };
}

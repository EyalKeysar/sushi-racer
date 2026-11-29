import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ENDLESS_TICK_MS,
  PRACTICE_COUNTDOWN_MS,
  startChaser,
  stepChaser,
  TEXT_REFILL_BELOW,
  type ChaserState,
} from '@sushi/shared';
import { apiGet, apiPost } from '../lib/api';
import { useSaveHistory } from './useSaveHistory';
import { useTypingEngine } from './useTypingEngine';

export type EndlessPhase = 'idle' | 'loading' | 'countdown' | 'running' | 'paused' | 'over';

const BEST_KEY = 'sr.endlessBest';
const readBest = () => Number(localStorage.getItem(BEST_KEY)) || 0;

const fetchChunk = (seed: number, index: number) =>
  apiGet<{ chunk: string }>(`/api/text/chunk?seed=${seed}&index=${index}`);

/** One Endless Belt game after another: text, countdown, chopsticks, result. */
export function useEndless(countdownMs = PRACTICE_COUNTDOWN_MS) {
  const [phase, setPhase] = useState<EndlessPhase>('idle');
  const [chaser, setChaser] = useState<ChaserState>(startChaser);
  const [goAt, setGoAt] = useState<number | null>(null);
  const [perfGo, setPerfGo] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [best, setBest] = useState(readBest);
  /** set once the finished game has reached the server (or failed to) */
  const [posted, setPosted] = useState<'no' | 'yes' | 'failed'>('no');
  const engine = useTypingEngine('', { locked: phase !== 'running', perfGo });
  const { reset, append, progressChars } = engine;

  const chaserRef = useRef(chaser);
  const progress = useRef(progressChars);
  progress.current = progressChars;
  /** identifies the current game, so late replies from an older one are dropped */
  const game = useRef({ id: 0, seed: 0, next: 0, fetching: false });

  const start = useCallback(async () => {
    const id = game.current.id + 1;
    const seed = Math.floor(Math.random() * 2 ** 32);
    game.current = { id, seed, next: 1, fetching: false };
    setError(null);
    setPhase('loading');
    try {
      const { chunk } = await fetchChunk(seed, 0);
      if (game.current.id !== id) return;
      reset(chunk);
      chaserRef.current = startChaser();
      setChaser(chaserRef.current);
      setPosted('no');
      setPerfGo(null);
      setGoAt(Date.now() + countdownMs);
      setPhase('countdown');
    } catch (e) {
      if (game.current.id !== id) return;
      setError(e instanceof Error ? e.message : 'Could not load the text');
      setPhase('idle');
    }
  }, [countdownMs, reset]);

  // leaving the page abandons the game
  useEffect(() => {
    const current = game;
    return () => {
      current.current.id += 1;
    };
  }, []);

  // keep text ahead of the typist
  const remaining = engine.state.text.length - progressChars;
  useEffect(() => {
    const g = game.current;
    if (phase !== 'running' && phase !== 'countdown') return;
    if (remaining >= TEXT_REFILL_BELOW || g.fetching) return;
    g.fetching = true;
    fetchChunk(g.seed, g.next)
      .then(({ chunk }) => {
        if (game.current !== g) return;
        g.next += 1;
        g.fetching = false;
        append(chunk);
      })
      // tried again on the next keystroke
      .catch(() => {
        g.fetching = false;
      });
  }, [phase, remaining, append]);

  // countdown → running; the clock carries on from where a pause left it
  useEffect(() => {
    if (phase !== 'countdown' || goAt === null) return;
    const t = setTimeout(
      () => {
        setPerfGo(performance.now() - chaserRef.current.elapsedMs);
        setPhase('running');
      },
      Math.max(0, goAt - Date.now()),
    );
    return () => clearTimeout(t);
  }, [phase, goAt]);

  // the chopsticks move by the time that really passed
  useEffect(() => {
    if (phase !== 'running') return;
    let last = performance.now();
    const t = setInterval(() => {
      const now = performance.now();
      chaserRef.current = stepChaser(chaserRef.current, now - last, progress.current);
      last = now;
      setChaser(chaserRef.current);
      if (chaserRef.current.over) setPhase('over');
    }, ENDLESS_TICK_MS);
    return () => clearInterval(t);
  }, [phase]);

  // a hidden tab pauses; coming back counts down again
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        setPhase((p) => (p === 'running' || p === 'countdown' ? 'paused' : p));
      } else if (phase === 'paused') {
        setGoAt(Date.now() + countdownMs);
        setPhase('countdown');
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [phase, countdownMs]);

  // one result per game
  const reported = useRef(0);
  useEffect(() => {
    const { id } = game.current;
    if (phase !== 'over' || reported.current === id) return;
    reported.current = id;
    const durationMs = Math.round(chaserRef.current.elapsedMs);
    const seconds = Math.floor(durationMs / 1000);
    const record = Math.max(seconds, readBest());
    localStorage.setItem(BEST_KEY, String(record));
    setBest(record);
    apiPost('/api/games/results', {
      game: 'ENDLESS',
      score: seconds,
      durationMs,
      meta: { chars: progress.current },
    })
      .then(() => setPosted('yes'))
      .catch(() => setPosted('failed'));
  }, [phase]);

  // `goAt` changes on every countdown, so each finished game is saved once
  useSaveHistory(engine, phase === 'over', goAt);

  return { phase, chaser, goAt, error, best, posted, engine, start };
}

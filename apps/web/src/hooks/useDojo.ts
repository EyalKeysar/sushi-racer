import { useCallback, useEffect, useState } from 'react';
import {
  DRILL_MS,
  needsPlacement,
  weaknesses,
  wpm,
  type KeyAggregate,
  type Weakness,
} from '@sushi/shared';
import { useIdentity } from '../context/IdentityContext';
import { apiGet, apiPost } from '../lib/api';
import { keyStore } from '../lib/keyStore';
import { aggregateTyping } from '../lib/typingAnalysis';
import type { TypingEngine } from './useTypingEngine';

export type DojoStage =
  | { name: 'loading' }
  | { name: 'error'; message: string }
  /** `needed`: too little is known to coach you */
  | { name: 'report'; weak: Weakness[]; needed: boolean }
  | { name: 'placement' }
  | { name: 'drill'; targets: string[] }
  | { name: 'done'; targets: string[]; after: KeyAggregate[]; speed: number };

const LETTERS = 'abcdefghijklmnopqrstuvwxyz';
const RANDOM_TARGETS = 3;

function randomLetters(): string[] {
  const pool = [...LETTERS];
  return Array.from(
    { length: RANDOM_TARGETS },
    () => pool.splice(Math.floor(Math.random() * pool.length), 1)[0] as string,
  );
}

const message = (e: unknown) => (e instanceof Error ? e.message : 'Could not load your history');

/** The dojo: your history, the coach's report, drills and lessons completed. */
export function useDojo() {
  const [stage, setStage] = useState<DojoStage>({ name: 'loading' });
  const [history, setHistory] = useState<KeyAggregate[]>([]);
  const [lessons, setLessons] = useState<number | null>(null);

  const countLessons = useCallback(() => {
    apiGet<{ count: number }>('/api/games/SENSEI/mine')
      .then(({ count }) => setLessons(count))
      .catch(() => setLessons(null));
  }, []);

  /** reads the history and shows the report (`placed`: a placement was just done) */
  const study = useCallback(async (placed = false) => {
    setStage({ name: 'loading' });
    try {
      const items = await keyStore.load();
      setHistory(items);
      const needed = !placed && needsPlacement(items);
      setStage({ name: 'report', weak: needed ? [] : weaknesses(items), needed });
    } catch (e) {
      setStage({ name: 'error', message: message(e) });
    }
  }, []);

  // not before we know whose history to read
  const who = useIdentity().identity?.id;
  useEffect(() => {
    if (!who) return;
    void study();
    countLessons();
  }, [who, study, countLessons]);

  const startPlacement = useCallback(() => setStage({ name: 'placement' }), []);

  const startDrill = useCallback((weak: Weakness[]) => {
    const targets = weak.length ? weak.map((w) => w.item) : randomLetters();
    setStage({ name: 'drill', targets });
  }, []);

  const finishPlacement = useCallback(
    async (engine: TypingEngine) => {
      await keyStore.save(aggregateTyping(engine.state.text, engine.recording));
      await study(true);
    },
    [study],
  );

  const finishDrill = useCallback(
    async (targets: string[], engine: TypingEngine) => {
      const after = aggregateTyping(engine.state.text, engine.recording);
      const speed = Math.round(wpm(engine.progressChars, DRILL_MS));
      setStage({ name: 'done', targets, after, speed });
      await keyStore.save(after);
      try {
        await apiPost('/api/games/results', {
          game: 'SENSEI',
          score: speed,
          durationMs: DRILL_MS,
          meta: { items: targets },
        });
        countLessons();
      } catch {
        /* the history is saved; only the lesson count misses out */
      }
    },
    [countLessons],
  );

  return {
    stage,
    history,
    lessons,
    study,
    startPlacement,
    startDrill,
    finishPlacement,
    finishDrill,
  };
}

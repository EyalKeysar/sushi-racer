import { useCallback, useEffect, useRef, useState } from 'react';
import {
  RAID_WORD_MAX,
  raidWords,
  TEXT_REFILL_BELOW,
  WORDS,
  type RaidSnapshot,
} from '@sushi/shared';
import { useSaveHistory } from './useSaveHistory';
import { useTypingEngine } from './useTypingEngine';

/**
 * Your own stream of words in a raid: starts with the fight, grows as you type, and reports every
 * finished word.
 */
export function useRaidTyping(
  snap: RaidSnapshot,
  locked: boolean,
  sendWord: (length: number) => void,
) {
  const [perfGo, setPerfGo] = useState<number | null>(null);
  const engine = useTypingEngine('', { locked, perfGo });
  const { reset, append, progressChars } = engine;
  const { text, committed } = engine.state;
  const index = Math.max(
    0,
    snap.players.findIndex((p) => p.playerId === snap.you),
  );
  /** the raid whose words these are, the next piece, and how much has been reported */
  const stream = useRef({ raidId: '', seed: 0, index: 0, next: 0, sent: 0 });

  const more = useCallback(() => {
    const s = stream.current;
    return raidWords(s.seed, s.index, s.next++, WORDS);
  }, []);

  useEffect(() => {
    if (snap.status !== 'FIGHT' || stream.current.raidId === snap.raidId) return;
    stream.current = { raidId: snap.raidId, seed: snap.seed, index, next: 0, sent: 0 };
    reset(more());
    setPerfGo(performance.now());
  }, [snap.status, snap.raidId, snap.seed, index, reset, more]);

  const remaining = text.length - progressChars;
  useEffect(() => {
    if (stream.current.raidId && remaining < TEXT_REFILL_BELOW) append(more());
  }, [remaining, append, more]);

  useEffect(() => {
    const s = stream.current;
    if (committed <= s.sent) return;
    const words = text.slice(s.sent, committed).split(' ').filter(Boolean);
    s.sent = committed;
    for (const word of words) sendWord(Math.min(RAID_WORD_MAX, word.length));
  }, [committed, text, sendWord]);

  const over = snap.status === 'WON' || snap.status === 'LOST';
  useSaveHistory(engine, over, snap.raidId);

  return engine;
}

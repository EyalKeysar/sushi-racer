import { useCallback, useState } from 'react';
import { emoteById, type RaceSnapshot } from '@sushi/shared';
import type { Emotes } from '../../hooks/useEmotes';
import { EmoteBar } from './EmoteBar';

const KEY = 'sr.muteEmotes';

export function useMutedEmotes() {
  const [muted, setMuted] = useState(() => localStorage.getItem(KEY) === '1');
  const set = useCallback((next: boolean) => {
    localStorage.setItem(KEY, next ? '1' : '0');
    setMuted(next);
  }, []);
  return [muted, set] as const;
}

export interface RaceEmotesProps {
  snapshot: RaceSnapshot;
  emotes: Emotes;
  muted: boolean;
  onMuted: (muted: boolean) => void;
}

/** The emote bar under the track (racers only) and what screen readers hear. */
export function RaceEmotes({ snapshot, emotes, muted, onMuted }: RaceEmotesProps) {
  const { latest } = emotes;
  const from = snapshot.racers.find((r) => r.racerId === latest?.racerId);
  const said = latest && emoteById(latest.emoteId);
  // read out only once the race is over, so nothing talks over your typing
  const announce =
    !muted && snapshot.status === 'FINISHED' && from && said
      ? `${from.displayName}: ${said.text}`
      : '';

  return (
    <>
      {snapshot.you && <EmoteBar muted={muted} onMuted={onMuted} />}
      <p aria-live="polite" className="sr-only" data-testid="emote-announcer">
        {announce}
      </p>
    </>
  );
}

import { useCallback, useState } from 'react';
import { emoteById } from '@sushi/shared';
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
  /** you sit at this table, so you may send */
  seated: boolean;
  /** the typing is over, so emotes may be read out */
  over: boolean;
  /** sender id → name */
  names: Record<string, string>;
  emotes: Emotes;
  muted: boolean;
  onMuted: (muted: boolean) => void;
}

/** The emote bar (for those at the table) and what screen readers hear. */
export function RaceEmotes({ seated, over, names, emotes, muted, onMuted }: RaceEmotesProps) {
  const { latest } = emotes;
  const from = latest ? names[latest.racerId] : undefined;
  const said = latest && emoteById(latest.emoteId);
  // read out only once the typing is over, so nothing talks over you
  const announce = !muted && over && from && said ? `${from}: ${said.text}` : '';

  return (
    <>
      {seated && <EmoteBar muted={muted} onMuted={onMuted} />}
      <p aria-live="polite" className="sr-only" data-testid="emote-announcer">
        {announce}
      </p>
    </>
  );
}

import { useEffect, useRef, useState } from 'react';
import { EMOTE_SHOW_MS } from '@sushi/shared';
import { getSocket } from '../lib/socket';

export interface Emotes {
  /** racerId → the emote showing above that racer */
  bubbles: Record<string, string>;
  /** the latest one received, for screen readers */
  latest: { racerId: string; emoteId: string; n: number } | null;
}

/** The emotes arriving in the race you are in; each shows for a moment. */
export function useEmotes(): Emotes {
  const [state, setState] = useState<Emotes>({ bubbles: {}, latest: null });
  const count = useRef(0);

  useEffect(() => {
    const socket = getSocket();
    const timers = new Map<string, ReturnType<typeof setTimeout>>();
    const onEmote = ({ racerId, emoteId }: { racerId: string; emoteId: string }) => {
      const n = ++count.current;
      setState((s) => ({
        bubbles: { ...s.bubbles, [racerId]: emoteId },
        latest: { racerId, emoteId, n },
      }));
      clearTimeout(timers.get(racerId));
      timers.set(
        racerId,
        setTimeout(() => {
          setState((s) => {
            const bubbles = { ...s.bubbles };
            delete bubbles[racerId];
            return { ...s, bubbles };
          });
        }, EMOTE_SHOW_MS),
      );
    };
    socket.on('race:emote', onEmote);
    return () => {
      socket.off('race:emote', onEmote);
      for (const t of timers.values()) clearTimeout(t);
    };
  }, []);

  return state;
}

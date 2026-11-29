import { useEffect, useRef } from 'react';
import { achievementById } from '@sushi/shared';
import { getSocket } from '../../lib/socket';
import { announceUnlocks, onUnlocks } from '../../lib/unlocks';
import { useToast } from '../ui/Toast';

/** "Unlocked: …" for each new achievement, from the socket or from a saved result. */
export function UnlockToasts() {
  const toast = useToast();
  const show = useRef(toast.show);
  show.current = toast.show;

  useEffect(
    () =>
      onUnlocks((ids) => {
        for (const id of ids) {
          const achievement = achievementById(id);
          if (achievement) show.current(`Unlocked: ${achievement.name}`);
        }
      }),
    [],
  );

  useEffect(() => {
    const socket = getSocket();
    const heard = (p: { ids: string[] }) => announceUnlocks(p.ids);
    socket.on('achievement:unlocked', heard);
    return () => {
      socket.off('achievement:unlocked', heard);
    };
  }, []);

  return null;
}

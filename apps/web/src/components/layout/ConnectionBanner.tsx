import { useEffect, useRef, useState } from 'react';
import { RECONNECT_GRACE_MS } from '@sushi/shared';
import { useIdentity } from '../../context/IdentityContext';
import { Spinner } from '../ui/Spinner';
import { useToast } from '../ui/Toast';

/** DESIGN §4.11 – shown on race/room pages while the socket is down. */
export function ConnectionBanner() {
  const { socketStatus } = useIdentity();
  const toast = useToast();
  const [lost, setLost] = useState(false);
  const wasDown = useRef(false);

  useEffect(() => {
    if (socketStatus === 'disconnected') {
      wasDown.current = true;
      const t = setTimeout(() => setLost(true), RECONNECT_GRACE_MS);
      return () => clearTimeout(t);
    }
    if (socketStatus === 'connected') {
      setLost(false);
      if (wasDown.current) toast.show('Reconnected');
      wasDown.current = false;
    }
  }, [socketStatus, toast]);

  if (socketStatus !== 'disconnected') return null;
  return (
    <div
      role="status"
      className="flex items-center justify-center gap-2 bg-warning-bg px-4 py-2 text-sm text-text"
    >
      {lost ? (
        <>
          Connection lost.
          <button type="button" className="text-link underline" onClick={() => location.reload()}>
            Reload
          </button>
        </>
      ) : (
        <>
          <Spinner /> Reconnecting…
        </>
      )}
    </div>
  );
}

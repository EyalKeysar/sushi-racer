import { useEffect, useState } from 'react';
import type { ServerNotice } from '@sushi/shared';
import { toLocalTime } from '../../lib/clock';
import { getSocket } from '../../lib/socket';

/** The admins' broadcast, under the header until it expires or you dismiss it. */
export function NoticeBanner() {
  const [notice, setNotice] = useState<ServerNotice | null>(null);

  useEffect(() => {
    const socket = getSocket();
    socket.on('server:notice', setNotice);
    return () => {
      socket.off('server:notice', setNotice);
    };
  }, []);

  useEffect(() => {
    if (!notice) return;
    const left = Math.max(0, toLocalTime(notice.expiresAt) - Date.now());
    const t = setTimeout(() => setNotice(null), left);
    return () => clearTimeout(t);
  }, [notice]);

  // the live region stays in the page, so a screen reader hears a new message
  return (
    <div role="status">
      {notice && (
        <div className="flex items-center justify-center gap-3 border-b border-border bg-warning-bg px-4 py-2 text-sm text-text">
          <span>{notice.message}</span>
          <button
            type="button"
            className="font-medium text-link underline"
            onClick={() => setNotice(null)}
          >
            Dismiss
          </button>
        </div>
      )}
    </div>
  );
}

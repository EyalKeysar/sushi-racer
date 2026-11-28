import type { AckResponse } from '@sushi/shared';
import type { SrClientSocket } from './socket';

let offset = 0;

/** Server epoch ms, corrected by the last clock sync. */
export function serverNow(): number {
  return Date.now() + offset;
}

/** Convert a server timestamp to the local Date.now() frame. */
export function toLocalTime(serverMs: number): number {
  return serverMs - offset;
}

export function setClockOffsetForTests(ms: number) {
  offset = ms;
}

function sample(socket: SrClientSocket): Promise<{ rtt: number; offset: number } | null> {
  return new Promise((resolve) => {
    const t0 = Date.now();
    const timer = setTimeout(() => resolve(null), 3000);
    socket.emit('time:sync', { clientNow: t0 }, (res: AckResponse<{ serverNow: number }>) => {
      clearTimeout(timer);
      const t1 = Date.now();
      if (!res.ok) return resolve(null);
      const rtt = t1 - t0;
      resolve({ rtt, offset: res.data.serverNow + rtt / 2 - t1 });
    });
  });
}

/** ARCH §13.3 – 3 sequential samples; keep the offset from the smallest RTT. */
export async function syncClock(socket: SrClientSocket): Promise<void> {
  let best: { rtt: number; offset: number } | null = null;
  for (let i = 0; i < 3; i++) {
    const s = await sample(socket);
    if (s && (!best || s.rtt < best.rtt)) best = s;
  }
  if (best) offset = best.offset;
}

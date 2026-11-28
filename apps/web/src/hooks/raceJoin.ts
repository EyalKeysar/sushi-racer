import { normalizeRoomCode, type AckResponse, type RaceSnapshot } from '@sushi/shared';
import { getSocket } from '../lib/socket';
import { raceStorage } from '../lib/raceStorage';

export type RaceSessionKind =
  { kind: 'public' } | { kind: 'spectate' } | { kind: 'room'; code: string; spectator: boolean };

export interface Resumed {
  raceId: string;
  youCommitted: number;
}

export function emitAck<T>(event: string, payload: unknown): Promise<AckResponse<T>> {
  const socket = getSocket();
  return new Promise((resolve) => {
    (socket.emit as (ev: string, p: unknown, ack: (r: AckResponse<T>) => void) => void)(
      event,
      payload,
      resolve,
    );
  });
}

const resync = (r: { raceId: string; channelId: string }) =>
  emitAck<RaceSnapshot>('race:resync', { raceId: r.raceId, channelId: r.channelId });

function joinFresh(kind: RaceSessionKind) {
  if (kind.kind === 'spectate') return emitAck<RaceSnapshot>('race:spectate', {});
  return kind.kind === 'room'
    ? emitAck<RaceSnapshot>('room:join', { code: kind.code, spectator: kind.spectator })
    : emitAck<RaceSnapshot>('queue:join', {});
}

/** ARCH §13.2 – after a page load, resume the stored race if it matches this page. */
export async function joinOrResume(
  kind: RaceSessionKind,
): Promise<{ res: AckResponse<RaceSnapshot>; resumed: Resumed | null }> {
  const cur = raceStorage.getCurrent();
  const matches =
    (kind.kind === 'public' && cur?.mode === 'PUBLIC') ||
    (kind.kind === 'room' &&
      !kind.spectator &&
      cur?.mode === 'PRIVATE' &&
      cur.roomCode === normalizeRoomCode(kind.code));
  if (cur && matches) {
    const res = await resync(cur);
    // a finished public race is over: matchmake instead
    if (res.ok && !(kind.kind === 'public' && res.data.status === 'FINISHED')) {
      const { raceId, youCommitted } = res.data;
      return { res, resumed: { raceId, youCommitted } };
    }
    raceStorage.clearEngine(cur.raceId);
    raceStorage.clearCurrent();
  }
  return { res: await joinFresh(kind), resumed: null };
}

/** ARCH §13.1–13.2 – after a socket reconnect; PRD E14 when the server lost the race. */
export async function rejoin(
  kind: RaceSessionKind,
  snap: RaceSnapshot,
): Promise<AckResponse<RaceSnapshot>> {
  if (snap.you) {
    const res = await resync(snap);
    if (res.ok) return res;
    const midRace = snap.status === 'COUNTDOWN' || snap.status === 'RACING';
    if (res.error.code === 'RACE_NOT_FOUND' && midRace) {
      return {
        ok: false,
        error: { code: 'RACE_NOT_FOUND', message: 'Connection lost. The race was cancelled.' },
      };
    }
  }
  return joinFresh(kind);
}

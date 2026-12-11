import type { SrServer } from './io';

export interface DisconnectWhich {
  /** leave the sockets of this session (its token hash) connected: the device asking */
  keep?: string;
  /** disconnect only the sockets of this session (its token hash) */
  only?: string;
}

/**
 * S01 – a socket checks who it is only when it connects, so when sessions end their sockets must
 * end too. Disconnects the sockets of an account (all, all but `keep`, or only `only`); their
 * pages then ask who they are again. Returns how many were disconnected.
 */
export function disconnectSessions(
  io: SrServer | undefined,
  userId: string,
  which: DisconnectWhich = {},
): number {
  let count = 0;
  for (const socket of io?.sockets.sockets.values() ?? []) {
    const { identity, sessionHash } = socket.data;
    if (identity.kind !== 'user' || identity.id !== userId) continue;
    if (which.keep !== undefined && sessionHash === which.keep) continue;
    if (which.only !== undefined && sessionHash !== which.only) continue;
    socket.disconnect(true);
    count++;
  }
  return count;
}

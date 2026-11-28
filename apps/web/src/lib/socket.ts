import { io, type Socket } from 'socket.io-client';
import type { ClientToServerEvents, ServerToClientEvents } from '@sushi/shared';

export type SrClientSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

let socket: SrClientSocket | null = null;

/** One shared socket (same origin; Vite proxies /socket.io in dev). Connected by IdentityProvider. */
export function getSocket(): SrClientSocket {
  if (!socket) {
    socket = io({ autoConnect: false, transports: ['websocket', 'polling'] });
  }
  return socket;
}

/** Tests: inject a fake socket. */
export function setSocketForTests(s: SrClientSocket | null) {
  socket = s;
}

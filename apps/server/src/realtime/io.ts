import type http from 'node:http';
import { parse } from 'cookie';
import { Server, type Socket } from 'socket.io';
import {
  RECONNECT_GRACE_MS,
  type ClientToServerEvents,
  type ServerToClientEvents,
} from '@sushi/shared';
import type { Deps } from '../deps';
import { resolveIdentity } from '../auth/identity';
import { registerHandlers, type SocketData } from './handlers';

// eslint-disable-next-line @typescript-eslint/no-empty-object-type
type InterServer = {};
export type SrServer = Server<ClientToServerEvents, ServerToClientEvents, InterServer, SocketData>;
export type SrSocket = Socket<ClientToServerEvents, ServerToClientEvents, InterServer, SocketData>;

/** ARCH §10 – Socket.IO server on the same origin, authenticated by the identity cookies. */
export function createIo(httpServer: http.Server, deps: Deps): SrServer {
  const io: SrServer = new Server(httpServer, {
    path: '/socket.io',
    serveClient: false,
    connectionStateRecovery: {
      maxDisconnectionDuration: RECONNECT_GRACE_MS,
      skipMiddlewares: true,
    },
    pingInterval: 10000,
    pingTimeout: 8000,
    maxHttpBufferSize: 64 * 1024,
  });

  io.use((socket, next) => {
    const cookies = parse(socket.request.headers.cookie ?? '');
    resolveIdentity(deps.prisma, cookies)
      .then((identity) => {
        if (!identity) return next(new Error('NO_IDENTITY'));
        socket.data.identity = identity;
        next();
      })
      .catch(() => next(new Error('NO_IDENTITY')));
  });

  io.on('connection', (socket) => registerHandlers(io, socket));
  return io;
}

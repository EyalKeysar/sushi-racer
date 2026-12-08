import type http from 'node:http';
import { parse } from 'cookie';
import { Server, type Socket } from 'socket.io';
import {
  RECONNECT_GRACE_MS,
  type ClientToServerEvents,
  type ServerToClientEvents,
} from '@sushi/shared';
import { RaidManager } from '../coop/RaidManager';
import { saveRaid } from '../coop/saveRaid';
import type { Deps } from '../deps';
import { resolveIdentity } from '../auth/identity';
import { RaceManager } from '../race/RaceManager';
import { saveRaceResults } from '../race/persist';
import { createRatings } from '../stats/ratings';
import { log } from '../logger';
import { Closing } from '../lifecycle/closing';
import { PendingWork } from '../lifecycle/pendingWork';
import type { RaceEmitter } from '../race/types';
import { createCreateLimits } from './createLimits';
import { registerHandlers, type SocketData } from './handlers';
import { announceUnlocks, tellUnlocks } from './unlocks';

// eslint-disable-next-line @typescript-eslint/no-empty-object-type
type InterServer = {};
export type SrServer = Server<ClientToServerEvents, ServerToClientEvents, InterServer, SocketData>;
export type SrSocket = Socket<ClientToServerEvents, ServerToClientEvents, InterServer, SocketData>;

export interface Realtime {
  io: SrServer;
  manager: RaceManager;
  raids: RaidManager;
  /** set while shutting down */
  closing: Closing;
  /** result saves still being written */
  pending: PendingWork;
}

/** ARCH §10 – Socket.IO server on the same origin, authenticated by the identity cookies. */
export function createRealtime(httpServer: http.Server, deps: Deps): Realtime {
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

  const emitter: RaceEmitter = {
    toSocket: (socketId, event, payload) => {
      (io.to(socketId).emit as (ev: string, p: unknown) => boolean)(event, payload);
    },
  };
  const ratings = createRatings(deps.prisma);
  const closing = new Closing();
  const limits = createCreateLimits();
  const pending = new PendingWork();
  const manager = new RaceManager({
    emitter,
    ratingOf: (identity) => ratings.get(identity),
    passages: deps.passages,
    timings: deps.config.timings,
    onRaceFinished: (race) => pending.track(saveRaceResults(deps.results, race)),
    closing,
    emotesAllowed: async () => (await deps.settings.get()).emotesEnabled,
  });

  const raids = new RaidManager({
    emitter,
    ratingOf: (identity) => ratings.get(identity),
    onEnd: (outcome) =>
      void pending.track(saveRaid(deps, outcome, (userId, ids) => tellUnlocks(io, userId, ids))),
    closing,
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

  io.on('connection', (socket) => {
    // warm the cache before this user can be in a race that adds bots
    ratings.refresh(socket.data.identity).catch((err: unknown) => {
      log.warn('Could not load rating', { err: String(err) });
    });
    registerHandlers(socket, manager, raids, deps, limits);
    const notice = manager.currentNotice();
    if (notice) socket.emit('server:notice', notice);
  });
  announceUnlocks(io, deps);
  return { io, manager, raids, closing, pending };
}

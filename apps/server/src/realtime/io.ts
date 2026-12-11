import type http from 'node:http';
import { parse } from 'cookie';
import { Server, type Socket } from 'socket.io';
import {
  RECONNECT_GRACE_MS,
  SESSION_COOKIE,
  type ClientToServerEvents,
  type ServerToClientEvents,
} from '@sushi/shared';
import { RaidManager } from '../coop/RaidManager';
import { saveRaid } from '../coop/saveRaid';
import type { Deps } from '../deps';
import { resolveIdentity } from '../auth/identity';
import { hashToken } from '../auth/sessions';
import { RaceManager } from '../race/RaceManager';
import { saveRaceResults } from '../race/persist';
import { createRatings } from '../stats/ratings';
import { log } from '../logger';
import { createHostAllowList, originAllowed, requestHost } from '../http/origin';
import { securityEvent } from '../http/securityLog';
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
/**
 * R34 – one typed event to one socket. `payload` is already tied to `event` by this signature;
 * Socket.IO's own emit types add acknowledgement wrappers per event, which TypeScript cannot
 * follow through a generic event name. Hence this one cast, as narrow as it can be.
 */
function emitTo<E extends keyof ServerToClientEvents>(
  io: SrServer,
  socketId: string,
  event: E,
  payload: Parameters<ServerToClientEvents[E]>[0],
) {
  const room = io.to(socketId);
  const emit = room.emit as (ev: E, p: Parameters<ServerToClientEvents[E]>[0]) => boolean;
  emit.call(room, event, payload);
}

/** whether the session with this token hash still exists and has not expired */
async function sessionAlive(deps: Deps, tokenHash: string): Promise<boolean> {
  try {
    const session = await deps.prisma.session.findUnique({
      where: { tokenHash },
      select: { expiresAt: true },
    });
    return !!session && session.expiresAt.getTime() > Date.now();
  } catch (err) {
    // a fresh connection runs the full check
    log.warn('Could not check a recovered socket', { err: String(err) });
    return false;
  }
}

export function createRealtime(httpServer: http.Server, deps: Deps): Realtime {
  const hostAllowed = createHostAllowList(deps.config.ALLOWED_HOSTS);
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
    // a page of another site (or another app on this host) must not use the player's cookies
    allowRequest: (req, callback) => {
      const origin = req.headers.origin;
      const host = requestHost(req.headers, deps.config.TRUST_PROXY);
      if (!hostAllowed(host)) {
        securityEvent('socket host refused', { host, ip: req.socket.remoteAddress });
        return callback(null, false);
      }
      const ok = originAllowed(origin, host, deps.config.ALLOWED_ORIGINS);
      if (!ok) securityEvent('socket origin refused', { origin, ip: req.socket.remoteAddress });
      callback(null, ok);
    },
  });

  const emitter: RaceEmitter = {
    toSocket: (socketId, event, payload) => emitTo(io, socketId, event, payload),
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
        const token = cookies[SESSION_COOKIE];
        socket.data.identity = identity;
        socket.data.sessionHash = identity.kind === 'user' && token ? hashToken(token) : null;
        next();
      })
      .catch(() => next(new Error('NO_IDENTITY')));
  });

  io.on('connection', (socket) => {
    // S01 – a recovered socket skipped the middleware: its session may have ended meanwhile
    if (socket.recovered && socket.data.sessionHash) {
      void sessionAlive(deps, socket.data.sessionHash).then((alive) => {
        if (!alive) socket.disconnect(true);
      });
    }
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

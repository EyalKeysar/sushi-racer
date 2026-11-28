import { ZodError, type ZodTypeAny, type z } from 'zod';
import type { AckResponse, Identity } from '@sushi/shared';
import { GameError } from '../race/errors';
import type { RaceManager } from '../race/RaceManager';
import { log } from '../logger';
import { schemas } from './schemas';
import type { SrSocket } from './io';

export interface SocketData {
  identity: Identity;
}

/**
 * Wrap a handler: validate the payload, run it, ack `{ok:true,data}` or `{ok:false,error}`.
 * Never throws into Socket.IO.
 */
export function wrap<S extends ZodTypeAny, T>(
  schema: S,
  fn: (payload: z.infer<S>) => T | Promise<T>,
) {
  return async (payload: unknown, ack?: (res: AckResponse<T>) => void) => {
    const reply = typeof ack === 'function' ? ack : () => {};
    try {
      const parsed = schema.parse(payload ?? {}) as z.infer<S>;
      reply({ ok: true, data: await fn(parsed) });
    } catch (err) {
      if (err instanceof GameError) {
        reply({ ok: false, error: { code: err.code, message: err.message } });
      } else if (err instanceof ZodError) {
        reply({ ok: false, error: { code: 'VALIDATION', message: 'Invalid payload' } });
      } else {
        log.error('Socket handler error', { err: err instanceof Error ? err.stack : String(err) });
        reply({
          ok: false,
          error: { code: 'INTERNAL', message: 'Something went wrong in the kitchen.' },
        });
      }
    }
  };
}

export function registerHandlers(socket: SrSocket, manager: RaceManager) {
  const identity = socket.data.identity;
  log.debug('socket connected', { id: socket.id, who: identity.displayName });
  manager.socketConnected(socket.id, identity);

  socket.on(
    'time:sync',
    wrap(schemas['time:sync'], () => ({ serverNow: Date.now() })),
  );
  socket.on(
    'queue:join',
    wrap(schemas['queue:join'], () => manager.joinPublic(identity, socket.id)),
  );
  socket.on(
    'race:spectate',
    wrap(schemas['race:spectate'], () => manager.spectatePublic(socket.id)),
  );
  socket.on(
    'room:create',
    wrap(schemas['room:create'], () => manager.rooms.create(identity)),
  );
  socket.on(
    'room:join',
    wrap(schemas['room:join'], (p) => manager.rooms.join(identity, socket.id, p.code, p.spectator)),
  );
  socket.on(
    'room:addBot',
    wrap(schemas['room:addBot'], () => {
      manager.rooms.addBot(identity, socket.id);
      return null;
    }),
  );
  socket.on(
    'room:removeBot',
    wrap(schemas['room:removeBot'], (p) => {
      manager.rooms.removeBot(identity, socket.id, p.racerId);
      return null;
    }),
  );
  socket.on(
    'room:start',
    wrap(schemas['room:start'], () => {
      manager.rooms.start(identity, socket.id);
      return null;
    }),
  );
  socket.on(
    'room:rematch',
    wrap(schemas['room:rematch'], () => {
      manager.rooms.rematch(identity, socket.id);
      return null;
    }),
  );
  socket.on(
    'race:leave',
    wrap(schemas['race:leave'], () => {
      manager.leave(identity, socket.id);
      return null;
    }),
  );
  socket.on(
    'race:resync',
    wrap(schemas['race:resync'], (p) => manager.resync(identity, socket.id, p.channelId)),
  );
  socket.on(
    'race:finish',
    wrap(schemas['race:finish'], (p) => manager.finish(identity, p)),
  );
  // no ack; invalid payloads are dropped silently (ARCH §9.2)
  socket.on('race:progress', (p: unknown) => {
    const parsed = schemas['race:progress'].safeParse(p);
    if (parsed.success) manager.progress(identity, parsed.data);
  });
  socket.on('disconnect', () => manager.disconnect(socket.id));
}

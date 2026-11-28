import { ZodError, type ZodTypeAny, type z } from 'zod';
import type { AckResponse, Identity } from '@sushi/shared';
import { GameError } from '../race/errors';
import { log } from '../logger';
import { schemas } from './schemas';
import type { SrServer, SrSocket } from './io';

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

export function registerHandlers(_io: SrServer, socket: SrSocket) {
  log.debug('socket connected', { id: socket.id, who: socket.data.identity.displayName });
  socket.on(
    'time:sync',
    wrap(schemas['time:sync'], () => ({ serverNow: Date.now() })),
  );
}

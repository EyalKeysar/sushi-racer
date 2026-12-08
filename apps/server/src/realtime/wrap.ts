import { ZodError, type ZodTypeAny, type z } from 'zod';
import type { AckResponse } from '@sushi/shared';
import { GameError } from '../race/errors';
import { log } from '../logger';
import { HttpError, knownDbError } from '../http/errors';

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
      if (err instanceof GameError || err instanceof HttpError) {
        reply({ ok: false, error: { code: err.code, message: err.message } });
      } else if (knownDbError(err)) {
        const e = knownDbError(err)!;
        reply({ ok: false, error: { code: e.code, message: e.message } });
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

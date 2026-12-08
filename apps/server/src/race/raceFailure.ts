import { log } from '../logger';
import { errText } from './gameTimers';
import type { Race } from './Race';

const MESSAGE = 'Something went wrong in the kitchen. This race was stopped.';

/**
 * A timer of this race threw (a bug). Stop this race only: a running race ends and is saved as
 * it stands; one that had not started is closed. Every other race goes on.
 */
export function stopAfterFailure(race: Race, err: unknown) {
  log.error('Race timer failed', { raceId: race.raceId, err: errText(err) });
  if (race.failed) return;
  race.failed = true;
  try {
    if (race.status === 'RACING') {
      race.finish();
      return;
    }
  } catch (again) {
    log.error('Race could not finish after a failure', {
      raceId: race.raceId,
      err: errText(again),
    });
  }
  race.dispose();
  const sockets = [
    ...race.racers.flatMap((r) => (r.socketId && r.connected ? [r.socketId] : [])),
    ...race.spectators,
  ];
  for (const s of sockets)
    race.emitter.toSocket(s, 'race:error', { code: 'INTERNAL', message: MESSAGE });
  race.opts.onEmpty?.(race);
}

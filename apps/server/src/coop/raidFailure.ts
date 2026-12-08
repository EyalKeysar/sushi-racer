import { log } from '../logger';
import { errText } from '../race/gameTimers';
import type { Raid } from './Raid';
import type { RaidEmitter } from './types';

/** A timer of this raid threw (a bug): stop the fight without a result; other raids go on. */
export function stopRaidAfterFailure(raid: Raid, emitter: RaidEmitter, err: unknown) {
  log.error('Raid timer failed', { code: raid.code, err: errText(err) });
  if (raid.status !== 'FIGHT') return;
  raid.halt();
  raid.status = 'LOST';
  raid.tasks = [];
  raid.attacking = false;
  for (const s of raid.seats) {
    if (!s.socketId || !s.connected) continue;
    emitter.toSocket(s.socketId, 'raid:error', {
      code: 'INTERNAL',
      message: 'Something went wrong in the kitchen. This fight was stopped.',
    });
  }
  try {
    raid.broadcast();
  } catch (again) {
    log.error('Raid could not report a failure', { code: raid.code, err: errText(again) });
  }
}

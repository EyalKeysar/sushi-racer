import type { RaidManager } from '../../coop/RaidManager';
import { identityKey } from '../../auth/identity';
import type { CreateLimits } from '../createLimits';
import type { SrSocket } from '../io';
import { schemas } from '../schemas';
import { createEventGate } from '../socketThrottle';
import { wrap } from '../wrap';

/** The co-op raid: its table, its words and its tasks. */
export function registerRaidHandlers(socket: SrSocket, raids: RaidManager, limits: CreateLimits) {
  const identity = socket.data.identity;
  const words = createEventGate('raid:word');

  socket.on(
    'raid:create',
    wrap(schemas['raid:create'], () => {
      limits.table(identityKey(identity));
      return raids.create(identity);
    }),
  );
  socket.on(
    'raid:join',
    wrap(schemas['raid:join'], (p) => {
      limits.join(identityKey(identity));
      return raids.join(identity, socket.id, p.code);
    }),
  );
  socket.on(
    'raid:start',
    wrap(schemas['raid:start'], () => {
      raids.start(socket.id);
      return null;
    }),
  );
  socket.on(
    'raid:task',
    wrap(schemas['raid:task'], (p) => {
      raids.task(socket.id, p.raidId, p.taskId);
      return null;
    }),
  );
  socket.on(
    'raid:leave',
    wrap(schemas['raid:leave'], () => {
      raids.leave(socket.id);
      return null;
    }),
  );
  socket.on(
    'raid:rematch',
    wrap(schemas['raid:rematch'], () => {
      raids.rematch(socket.id);
      return null;
    }),
  );
  // no ack; invalid payloads are dropped silently
  socket.on('raid:word', (p: unknown) => {
    if (!words()) return;
    const parsed = schemas['raid:word'].safeParse(p);
    if (parsed.success) raids.word(socket.id, parsed.data.raidId, parsed.data.length);
  });
}

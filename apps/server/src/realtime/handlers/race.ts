import type { RaceManager } from '../../race/RaceManager';
import type { SrSocket } from '../io';
import { schemas } from '../schemas';
import { createEventGate } from '../socketThrottle';
import { wrap } from '../wrap';

/** Joining, watching and typing in a race. */
export function registerRaceHandlers(socket: SrSocket, manager: RaceManager) {
  const identity = socket.data.identity;
  const progress = createEventGate('race:progress');

  socket.on(
    'queue:join',
    wrap(schemas['queue:join'], () => manager.joinPublic(identity, socket.id)),
  );
  socket.on(
    'race:spectate',
    wrap(schemas['race:spectate'], () => manager.spectatePublic(socket.id)),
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
  socket.on(
    'race:eliminate',
    wrap(schemas['race:eliminate'], (p) => {
      manager.eliminate(identity, p);
      return null;
    }),
  );
  // no ack; invalid payloads are dropped silently (ARCH §9.2)
  socket.on('race:progress', (p: unknown) => {
    if (!progress()) return;
    const parsed = schemas['race:progress'].safeParse(p);
    if (parsed.success) manager.progress(identity, parsed.data);
  });
}

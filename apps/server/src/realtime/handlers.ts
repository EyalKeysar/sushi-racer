import type { Identity } from '@sushi/shared';
import type { RaidManager } from '../coop/RaidManager';
import type { Deps } from '../deps';
import type { RaceManager } from '../race/RaceManager';
import { log } from '../logger';
import { registerEmoteHandlers } from './handlers/emotes';
import { registerRaidHandlers } from './handlers/raid';
import { registerRaceHandlers } from './handlers/race';
import { registerRoomHandlers } from './handlers/rooms';
import type { CreateLimits } from './createLimits';
import { schemas } from './schemas';
import { wrap } from './wrap';
import type { SrSocket } from './io';

export { wrap };

export interface SocketData {
  identity: Identity;
  /** S01 – hash of the session cookie the socket signed in with; null for guests */
  sessionHash: string | null;
}

export function registerHandlers(
  socket: SrSocket,
  manager: RaceManager,
  raids: RaidManager,
  deps: Deps,
  limits: CreateLimits,
) {
  const identity = socket.data.identity;
  log.debug('socket connected', { id: socket.id, who: identity.displayName });
  manager.socketConnected(socket.id, identity);

  socket.on(
    'time:sync',
    wrap(schemas['time:sync'], () => ({ serverNow: Date.now() })),
  );
  registerRaceHandlers(socket, manager);
  registerRoomHandlers(socket, manager, limits);
  registerEmoteHandlers(socket, manager, raids, deps);
  registerRaidHandlers(socket, raids, limits);
  socket.on('disconnect', () => {
    manager.disconnect(socket.id);
    raids.disconnect(socket.id);
  });
}

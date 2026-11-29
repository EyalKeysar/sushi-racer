import type { Identity } from '@sushi/shared';
import type { Deps } from '../deps';
import type { RaceManager } from '../race/RaceManager';
import { log } from '../logger';
import { registerEmoteHandlers } from './handlers/emotes';
import { registerRaceHandlers } from './handlers/race';
import { registerRoomHandlers } from './handlers/rooms';
import { schemas } from './schemas';
import { wrap } from './wrap';
import type { SrSocket } from './io';

export { wrap };

export interface SocketData {
  identity: Identity;
}

export function registerHandlers(socket: SrSocket, manager: RaceManager, deps: Deps) {
  const identity = socket.data.identity;
  log.debug('socket connected', { id: socket.id, who: identity.displayName });
  manager.socketConnected(socket.id, identity);

  socket.on(
    'time:sync',
    wrap(schemas['time:sync'], () => ({ serverNow: Date.now() })),
  );
  registerRaceHandlers(socket, manager);
  registerRoomHandlers(socket, manager);
  registerEmoteHandlers(socket, manager, deps);
  socket.on('disconnect', () => manager.disconnect(socket.id));
}

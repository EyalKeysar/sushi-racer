import { identityKey } from '../../auth/identity';
import type { RaceManager } from '../../race/RaceManager';
import type { CreateLimits } from '../createLimits';
import type { SrSocket } from '../io';
import { schemas } from '../schemas';
import { wrap } from '../wrap';

/** Private rooms: creating, joining and the host's actions. */
export function registerRoomHandlers(socket: SrSocket, manager: RaceManager, limits: CreateLimits) {
  const identity = socket.data.identity;

  socket.on(
    'room:create',
    wrap(schemas['room:create'], () => {
      limits.table(identityKey(identity));
      return manager.rooms.create(identity);
    }),
  );
  socket.on(
    'room:join',
    wrap(schemas['room:join'], (p) => {
      limits.join(identityKey(identity));
      return manager.rooms.join(identity, socket.id, p.code, p.spectator);
    }),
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
    'room:setRules',
    wrap(schemas['room:setRules'], (p) => {
      manager.rooms.setRules(identity, socket.id, p);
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
}

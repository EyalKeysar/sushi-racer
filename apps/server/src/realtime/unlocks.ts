import { evaluateUser } from '../achievements/evaluate';
import type { Deps } from '../deps';
import type { SrServer } from './io';

/** Tells every open page of an account what it has just unlocked. */
export function tellUnlocks(io: SrServer, userId: string, ids: string[]) {
  for (const socket of io.sockets.sockets.values()) {
    const who = socket.data.identity;
    if (who.kind === 'user' && who.id === userId) socket.emit('achievement:unlocked', { ids });
  }
}

/** After a race is saved, checks its racers' achievements and tells them what is new. */
export function announceUnlocks(io: SrServer, deps: Deps) {
  deps.results.onSaved(async ({ mode, userIds }) => {
    // the practice route checks for itself, and answers with the news
    if (mode === 'PRACTICE') return;
    for (const userId of userIds) {
      const ids = await evaluateUser(deps.prisma, userId);
      if (ids.length > 0) tellUnlocks(io, userId, ids);
    }
  });
}

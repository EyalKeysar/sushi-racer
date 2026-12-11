import { canEmote, emoteAchievement, emoteById, type Identity } from '@sushi/shared';
import type { RaidManager } from '../../coop/RaidManager';
import type { Deps } from '../../deps';
import { GameError } from '../../race/errors';
import type { RaceManager } from '../../race/RaceManager';
import type { SrSocket } from '../io';
import { schemas } from '../schemas';
import { createEmoteGate } from '../socketThrottle';
import { wrap } from '../wrap';

/** Refuses an emote the server has turned off, does not know, or this player has not unlocked. */
async function checkEmote(deps: Deps, who: Identity, emoteId: string) {
  if (!(await deps.settings.get()).emotesEnabled) {
    throw new GameError('FORBIDDEN', 'Emotes are turned off.');
  }
  const needed = emoteAchievement(emoteId);
  const unlocked =
    needed && who.kind === 'user'
      ? await deps.prisma.unlock.findMany({
          where: { userId: who.id, achievementId: needed.id },
          select: { achievementId: true },
        })
      : [];
  if (
    !emoteById(emoteId) ||
    !canEmote(
      emoteId,
      unlocked.map((u) => u.achievementId),
    )
  ) {
    throw new GameError('VALIDATION', "You can't use that emote.");
  }
}

/** Emotes go to the table this socket sits at: a raid, or a race. */
export function registerEmoteHandlers(
  socket: SrSocket,
  manager: RaceManager,
  raids: RaidManager,
  deps: Deps,
) {
  const identity = socket.data.identity;
  const cooldown = createEmoteGate();
  socket.on(
    'race:emote',
    wrap(schemas['race:emote'], async (p) => {
      // S03 – before the settings read and the database query
      cooldown.check();
      await checkEmote(deps, identity, p.emoteId);
      const raid = raids.seatOf(socket.id);
      if (raid) raid.raid.emote(raid.seat.playerId, p.emoteId);
      else manager.emote(socket.id, p.emoteId);
      cooldown.sent();
      return null;
    }),
  );
}

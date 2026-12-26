import { raidHp, type RaidSnapshot } from '@sushi/shared';
import type { Raid } from './Raid';

/** What one player is told about the raid. */
export function raidSnapshot(raid: Raid, forPlayerId: string | null): RaidSnapshot {
  const host = raid.hostId();
  // in the lobby the chef grows as people sit down
  const lobbyHp = raid.status === 'LOBBY' ? raidHp(raid.seats.map((s) => s.rating)) : null;
  return {
    raidId: raid.raidId,
    code: raid.code,
    status: raid.status,
    hp: lobbyHp ?? raid.hp,
    maxHp: lobbyHp ?? raid.maxHp,
    phase: raid.phase,
    players: raid.seats.map((s) => ({
      playerId: s.playerId,
      displayName: s.identity.displayName,
      sushi: s.identity.sushi,
      isHost: s.playerId === host,
      connected: s.connected,
      hearts: s.hearts,
      downed: s.downed,
      frozen: s.grabbed || !s.connected,
      damage: s.damage,
      saves: s.saves,
      revives: s.revives,
      ...(s.identity.cosmetics && { cosmetics: s.identity.cosmetics }),
    })),
    tasks: raid.tasks.map((t) => ({ ...t })),
    steamUntil: raid.steamUntil,
    windingUp: raid.windingUp,
    endsAt: raid.endsAt,
    seed: raid.seed,
    you: forPlayerId && raid.seat(forPlayerId) ? forPlayerId : null,
    serverNow: raid.now(),
  };
}

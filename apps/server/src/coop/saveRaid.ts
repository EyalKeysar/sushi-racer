import { evaluateUser } from '../achievements/evaluate';
import type { Deps } from '../deps';
import { log } from '../logger';
import type { RaidOutcome } from './types';

/**
 * Stores one result per player of a finished raid and checks their achievements. Calls
 * `announce` for each account with something new. Never throws.
 */
export async function saveRaid(
  deps: Pick<Deps, 'prisma'>,
  outcome: RaidOutcome,
  announce: (userId: string, ids: string[]) => void,
): Promise<void> {
  const { prisma } = deps;
  try {
    await prisma.gameResult.createMany({
      data: outcome.players.map((p) => ({
        userId: p.identity.kind === 'user' ? p.identity.id : null,
        guestId: p.identity.kind === 'guest' ? p.identity.id : null,
        game: 'RAID',
        score: outcome.won ? 1 : 0,
        durationMs: Math.round(outcome.durationMs),
        meta: JSON.stringify({
          damage: p.damage,
          saves: p.saves,
          revives: p.revives,
          downed: p.everDowned,
          teamDowned: outcome.teamDowned,
        }),
      })),
    });
    for (const p of outcome.players) {
      if (p.identity.kind !== 'user') continue;
      const ids = await evaluateUser(prisma, p.identity.id);
      if (ids.length > 0) announce(p.identity.id, ids);
    }
  } catch (err) {
    log.error('Could not save a raid', {
      raidId: outcome.raidId,
      err: err instanceof Error ? err.message : String(err),
    });
  }
}

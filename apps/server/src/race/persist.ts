import type { PrismaClient } from '@prisma/client';
import { log } from '../logger';
import type { Race } from './Race';

/** ARCH §11.1 – store one Race row + one RaceResult per racer. Never throws. */
export async function saveRaceResults(prisma: PrismaClient, race: Race): Promise<void> {
  if (race.goAt === null) return;
  try {
    await prisma.race.create({
      data: {
        id: race.raceId,
        mode: race.mode,
        roomCode: race.roomCode,
        passageId: race.passage.id,
        racerCount: race.racerCountAtGo || race.racers.length,
        startedAt: new Date(race.goAt),
        endedAt: new Date(),
        results: {
          create: race.racers.map((r) => ({
            userId: r.identity?.kind === 'user' ? r.identity.id : null,
            guestId: r.identity?.kind === 'guest' ? r.identity.id : null,
            isBot: r.isBot,
            displayName: r.displayName,
            sushi: r.sushi,
            mode: race.mode,
            slot: r.slot,
            place: r.status === 'FINISHED' ? r.place : null,
            finished: r.status === 'FINISHED',
            wpm: r.wpm,
            accuracy: r.accuracy,
            durationMs: r.status === 'FINISHED' ? r.durationMs : null,
            progressChars: r.progressChars,
          })),
        },
      },
    });
  } catch (err) {
    log.error('Failed to save race results', {
      raceId: race.raceId,
      err: err instanceof Error ? err.message : String(err),
    });
  }
}

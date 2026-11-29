import type { PrismaClient } from '@prisma/client';
import type { CodeLanguage, RaceMode, TextKind } from '@sushi/shared';
import { log } from '../logger';

/** One racer's row, as stored. */
export interface ResultRow {
  userId: string | null;
  guestId: string | null;
  isBot: boolean;
  displayName: string;
  sushi: string;
  mode: RaceMode;
  /** `encodeRules` of the rules it was typed under */
  rules: string;
  /** whether it counts toward WPM statistics */
  ranked: boolean;
  textKind: TextKind;
  /** the code language, if it was code */
  language: CodeLanguage | null;
  slot: number;
  place: number | null;
  finished: boolean;
  wpm: number;
  accuracy: number | null;
  durationMs: number | null;
  progressChars: number;
}

export interface RaceRecord {
  id: string;
  mode: RaceMode;
  roomCode: string | null;
  passageId: string;
  racerCount: number;
  startedAt: Date;
  endedAt: Date;
  results: ResultRow[];
}

export interface SavedEvent {
  raceId: string;
  mode: RaceMode;
  /** distinct accounts that have a result in this race */
  userIds: string[];
}

export interface ResultRecorder {
  /** writes the race and its results, then runs the hooks; throws if the write fails */
  recordRace(record: RaceRecord): Promise<void>;
  onSaved(hook: (event: SavedEvent) => void | Promise<void>): void;
}

/** The one place that writes races and results (ARCH §11.1). */
export function createResultRecorder(prisma: PrismaClient): ResultRecorder {
  const hooks: ((event: SavedEvent) => void | Promise<void>)[] = [];

  return {
    async recordRace({ results, ...race }) {
      await prisma.race.create({ data: { ...race, results: { create: results } } });

      const userIds = results.flatMap((r) => (r.userId === null ? [] : [r.userId]));
      const event: SavedEvent = {
        raceId: race.id,
        mode: race.mode,
        userIds: [...new Set(userIds)],
      };
      for (const hook of hooks) {
        try {
          await hook(event);
        } catch (err) {
          log.error('Result hook failed', {
            raceId: race.id,
            err: err instanceof Error ? err.message : String(err),
          });
        }
      }
    },
    onSaved(hook) {
      hooks.push(hook);
    },
  };
}

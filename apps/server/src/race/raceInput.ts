import {
  accuracy,
  round2,
  type FinishPayload,
  type FinishResultDTO,
  type ProgressPayload,
} from '@sushi/shared';
import { GameError } from './errors';
import type { Race } from './Race';

/** What a racer reports while typing (trusted: no anti-cheat). */

export function handleProgress(race: Race, racerId: string, p: ProgressPayload): void {
  const r = race.racer(racerId);
  if (!r || race.status !== 'RACING' || r.status !== 'RACING' || p.raceId !== race.raceId) return;
  if (p.committed > p.progressChars || p.progressChars >= race.L) return;
  r.committed = p.committed;
  r.progressChars = p.progressChars;
  const elapsed = race.now() - (race.goAt ?? race.now());
  r.wpm = elapsed < 1000 ? 0 : race.speed(p.progressChars, elapsed);
}

export function handleFinish(race: Race, racerId: string, p: FinishPayload): FinishResultDTO {
  const r = race.racer(racerId);
  if (!r) throw new GameError('NOT_IN_RACE', 'You are not in this race');
  if (race.status !== 'RACING' || r.status !== 'RACING' || p.raceId !== race.raceId) {
    throw new GameError('BAD_STATE', 'Not racing');
  }
  const durationMs = Math.max(1, race.now() - (race.goAt ?? race.now()));
  r.status = 'FINISHED';
  r.progressChars = race.L;
  r.committed = race.L;
  r.durationMs = durationMs;
  r.wpm = race.speed(race.L, durationMs);
  r.accuracy = round2(accuracy(p.correctKeystrokes, p.totalKeystrokes));
  r.place = race.takePlace();
  race.broadcastState();
  race.checkEnd();
  return { place: r.place, wpm: r.wpm, accuracy: r.accuracy, durationMs };
}

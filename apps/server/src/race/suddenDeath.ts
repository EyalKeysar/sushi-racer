import {
  accuracy,
  round2,
  SUDDEN_DEATH_BOT_FAIL_CHANCE,
  SUDDEN_DEATH_BOT_FAIL_MAX,
  SUDDEN_DEATH_BOT_FAIL_MIN,
  type EliminatePayload,
} from '@sushi/shared';
import { GameError } from './errors';
import type { Race } from './Race';
import type { RaceRule } from './rules';
import type { RacerState } from './types';

/** Sudden Death: one wrong key ends your race. Bots slip too, some of the time. */
export const suddenDeath: RaceRule = {
  onGo(race) {
    for (const r of race.racers) {
      if (!r.bot) continue;
      const slips = race.rng.next() < SUDDEN_DEATH_BOT_FAIL_CHANCE;
      r.failAtChars = slips
        ? Math.floor(
            race.L * race.rng.uniform(SUDDEN_DEATH_BOT_FAIL_MIN, SUDDEN_DEATH_BOT_FAIL_MAX),
          )
        : null;
    }
  },
  onBotProgress(race, r) {
    if (r.failAtChars === null || r.progressChars < r.failAtChars) return false;
    knockOut(race, r, r.failAtChars);
    return true;
  },
  onRoundReset(_race, r) {
    r.eliminated = false;
    r.failAtChars = null;
  },
};

function knockOut(race: Race, r: RacerState, progressChars: number) {
  r.progressChars = progressChars;
  r.eliminated = true;
  race.dnf(r);
}

/** `race:eliminate` – the server trusts the position and keystrokes the client reports. */
export function eliminate(race: Race, racerId: string, p: EliminatePayload): void {
  const r = race.racer(racerId);
  if (
    !race.rules.suddenDeath ||
    race.status !== 'RACING' ||
    !r ||
    r.status !== 'RACING' ||
    p.raceId !== race.raceId
  ) {
    throw new GameError('BAD_STATE', 'Not racing');
  }
  const progressChars = Math.min(p.progressChars, race.L - 1);
  r.committed = Math.min(r.committed, progressChars);
  r.accuracy = round2(accuracy(p.correctKeystrokes, p.totalKeystrokes));
  knockOut(race, r, progressChars);
  race.broadcastState();
  race.checkEnd();
}

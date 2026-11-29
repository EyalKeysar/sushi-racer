import {
  ENDLESS_HEAD_START,
  ENDLESS_MAX_GAP,
  ENDLESS_MAX_WPM,
  ENDLESS_RAMP_WPM_PER_S,
  ENDLESS_START_WPM,
} from './constants';

/** Endless Belt: the chef's chopsticks chase you along the text, faster and faster. */

export interface ChaserState {
  elapsedMs: number;
  /** the chopsticks' position, in characters */
  chaser: number;
  over: boolean;
}

export const startChaser = (): ChaserState => ({
  elapsedMs: 0,
  chaser: -ENDLESS_HEAD_START,
  over: false,
});

export function chaserWpm(elapsedMs: number): number {
  return Math.min(ENDLESS_MAX_WPM, ENDLESS_START_WPM + (ENDLESS_RAMP_WPM_PER_S * elapsedMs) / 1000);
}

/** Moves time on by `dtMs` for a typist at `progress` characters. No change once over. */
export function stepChaser(s: ChaserState, dtMs: number, progress: number): ChaserState {
  if (s.over) return s;
  const elapsedMs = s.elapsedMs + dtMs;
  const moved = s.chaser + (chaserWpm(elapsedMs) * 5 * dtMs) / 60_000;
  // a fast typist can only get so far ahead
  const chaser = Math.max(moved, progress - ENDLESS_MAX_GAP);
  return { elapsedMs, chaser, over: chaser >= progress };
}

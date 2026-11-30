import { RAID_CHUNK_CHARS, RAID_HP_MINUTES, RAID_RATING_MAX, RAID_RATING_MIN } from './constants';
import { mulberry32 } from './rng';

/** The Hungry Chef: rules both sides need. */

const PHASE_2_AT = 0.66;
const PHASE_3_AT = 0.33;
const STREAM_STRIDE = 1009;

/** The chef is as big as the team is fast. */
export function raidHp(ratings: readonly number[]): number {
  const total = ratings.reduce(
    (sum, r) => sum + Math.min(RAID_RATING_MAX, Math.max(RAID_RATING_MIN, r)),
    0,
  );
  return Math.round(total * 5 * RAID_HP_MINUTES);
}

export function raidPhase(hp: number, maxHp: number): 1 | 2 | 3 {
  const share = maxHp > 0 ? hp / maxHp : 1;
  return share <= PHASE_3_AT ? 3 : share <= PHASE_2_AT ? 2 : 1;
}

/**
 * A player's text, a piece at a time: about 200 characters of random words ending with a space.
 * The same arguments always give the same piece.
 */
export function raidWords(
  seed: number,
  playerIndex: number,
  chunkIndex: number,
  words: readonly string[],
): string {
  const rng = mulberry32((seed + playerIndex * STREAM_STRIDE + chunkIndex) >>> 0);
  let chunk = '';
  while (chunk.length < RAID_CHUNK_CHARS) chunk += `${rng.pick(words)} `;
  return chunk;
}

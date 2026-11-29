import { FOG_MIST_AHEAD, FOG_WHITEOUT_PREVIEW_MS, type FogLevel } from '@sushi/shared';

/** how a passage is hidden right now */
export interface Fog {
  level: FogLevel;
  /** null before GO */
  msSinceGo: number | null;
}

/**
 * Fog of Rice: whether a word is hidden. Words already typed never are; before GO everything else
 * is.
 */
export function isWordHidden(
  level: FogLevel,
  wordIndex: number,
  currentIndex: number,
  msSinceGo: number | null,
): boolean {
  if (wordIndex < currentIndex) return false;
  if (msSinceGo === null) return true;
  if (level === 'MIST') return wordIndex > currentIndex + FOG_MIST_AHEAD;
  if (level === 'FOG') return wordIndex > currentIndex;
  return msSinceGo >= FOG_WHITEOUT_PREVIEW_MS;
}

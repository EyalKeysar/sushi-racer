/** ARCH §13.2 – tab-local race memory so a reload can resume where you were. */

export interface CurrentRace {
  raceId: string;
  channelId: string;
  mode: 'PUBLIC' | 'PRIVATE';
  roomCode: string | null;
}

export interface EngineSnapshot {
  committed: number;
  totalKeystrokes: number;
  correctKeystrokes: number;
}

const CURRENT_KEY = 'sr.currentRace';
const engineKey = (raceId: string) => `sr.engine.${raceId}`;

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0;

/** R27 – stored data may be old or edited by hand: only the exact shape counts. */
export function isCurrentRace(v: unknown): v is CurrentRace {
  return (
    isRecord(v) &&
    typeof v.raceId === 'string' &&
    typeof v.channelId === 'string' &&
    (v.mode === 'PUBLIC' || v.mode === 'PRIVATE') &&
    (v.roomCode === null || typeof v.roomCode === 'string')
  );
}

export function isEngineSnapshot(v: unknown): v is EngineSnapshot {
  return (
    isRecord(v) &&
    isCount(v.committed) &&
    isCount(v.totalKeystrokes) &&
    isCount(v.correctKeystrokes) &&
    v.correctKeystrokes <= v.totalKeystrokes
  );
}

function read<T>(key: string, valid: (v: unknown) => v is T): T | null {
  try {
    const v = sessionStorage.getItem(key);
    if (!v) return null;
    const parsed: unknown = JSON.parse(v);
    return valid(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export const raceStorage = {
  getCurrent: () => read(CURRENT_KEY, isCurrentRace),
  setCurrent: (c: CurrentRace) => sessionStorage.setItem(CURRENT_KEY, JSON.stringify(c)),
  clearCurrent: () => sessionStorage.removeItem(CURRENT_KEY),

  loadEngine: (raceId: string) => read(engineKey(raceId), isEngineSnapshot),
  saveEngine: (raceId: string, s: EngineSnapshot) =>
    sessionStorage.setItem(engineKey(raceId), JSON.stringify(s)),
  clearEngine: (raceId: string) => sessionStorage.removeItem(engineKey(raceId)),
};

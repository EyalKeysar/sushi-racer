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

function read<T>(key: string): T | null {
  try {
    const v = sessionStorage.getItem(key);
    return v ? (JSON.parse(v) as T) : null;
  } catch {
    return null;
  }
}

export const raceStorage = {
  getCurrent: () => read<CurrentRace>(CURRENT_KEY),
  setCurrent: (c: CurrentRace) => sessionStorage.setItem(CURRENT_KEY, JSON.stringify(c)),
  clearCurrent: () => sessionStorage.removeItem(CURRENT_KEY),

  loadEngine: (raceId: string) => read<EngineSnapshot>(engineKey(raceId)),
  saveEngine: (raceId: string, s: EngineSnapshot) =>
    sessionStorage.setItem(engineKey(raceId), JSON.stringify(s)),
  clearEngine: (raceId: string) => sessionStorage.removeItem(engineKey(raceId)),
};

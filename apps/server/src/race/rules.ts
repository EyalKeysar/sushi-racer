import type { Race } from './Race';
import type { RacerState } from './types';

/** Hooks a game mode uses to change how a race runs, without new conditions in `Race`. */
export interface RaceRule {
  /** at GO, after every racer is RACING */
  onGo?(race: Race): void;
  /** each tick, after a bot moved; return true if the hook ended that bot's race */
  onBotProgress?(race: Race, racer: RacerState): boolean;
  /** for each racer when a rematch resets the round */
  onRoundReset?(race: Race, racer: RacerState): void;
}

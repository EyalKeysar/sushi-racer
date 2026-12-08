import { GameError } from '../race/errors';

/** Set while the server shuts down: no new games start (R03). */
export class Closing {
  private closing = false;

  get active() {
    return this.closing;
  }

  begin() {
    this.closing = true;
  }

  /** throws when the server is closing */
  assertOpen() {
    if (this.closing) {
      throw new GameError('BAD_STATE', 'The kitchen is closing for a moment. Try again soon.');
    }
  }
}

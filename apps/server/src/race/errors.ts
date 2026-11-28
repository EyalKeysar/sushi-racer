import type { ErrorCode } from '@sushi/shared';

/** Error thrown by race/socket logic; turned into an ack `{ ok: false, error }`. */
export class GameError extends Error {
  constructor(
    public readonly code: ErrorCode,
    message: string,
  ) {
    super(message);
  }
}

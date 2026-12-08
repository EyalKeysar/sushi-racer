import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Identity } from '@sushi/shared';
import { RaidManager } from '../coop/RaidManager';
import { GameError } from '../race/errors';
import { Closing } from './closing';
import { PendingWork } from './pendingWork';
import { CLOSING_MESSAGE, shutDown, type ShutdownParts } from './shutdown';

beforeEach(() => vi.useFakeTimers({ now: 1_000_000 }));
afterEach(() => vi.useRealTimers());

function parts(over: Partial<ShutdownParts> = {}) {
  const closed = vi.fn(async () => {});
  const announced = vi.fn();
  const p: ShutdownParts = {
    closing: new Closing(),
    pending: new PendingWork(),
    gamesRunning: () => 0,
    announce: announced,
    close: closed,
    ...over,
  };
  return { p, closed, announced };
}

describe('shutDown', () => {
  it('waits for a running game and its result save, then closes', async () => {
    let games = 1;
    let saved = false;
    const { p, closed, announced } = parts({ gamesRunning: () => games });
    const done = shutDown(p);
    expect(p.closing.active).toBe(true);
    expect(announced).toHaveBeenCalledWith(expect.objectContaining({ message: CLOSING_MESSAGE }));
    await vi.advanceTimersByTimeAsync(3000);
    expect(closed).not.toHaveBeenCalled();
    // the race ends; its result takes a moment to save
    games = 0;
    void p.pending.track(
      new Promise<void>((resolve) => setTimeout(() => ((saved = true), resolve()), 500)),
    );
    await vi.advanceTimersByTimeAsync(1000);
    await expect(done).resolves.toBe('drained');
    expect(saved).toBe(true);
    expect(closed).toHaveBeenCalledTimes(1);
  });

  it('never waits longer than the limit', async () => {
    const { p, closed } = parts({ gamesRunning: () => 1, maxWaitMs: 5000 });
    const done = shutDown(p);
    await vi.advanceTimersByTimeAsync(5500);
    await expect(done).resolves.toBe('timeout');
    expect(closed).toHaveBeenCalledTimes(1);
  });

  it('closes at once when nothing is running', async () => {
    const { p, closed } = parts();
    await expect(shutDown(p)).resolves.toBe('drained');
    expect(closed).toHaveBeenCalled();
  });
});

describe('Closing', () => {
  it('refuses new raids while closing', () => {
    const closing = new Closing();
    const raids = new RaidManager({ emitter: { toSocket: () => {} }, closing });
    const me: Identity = { kind: 'guest', id: 'x', displayName: 'X', sushi: 'tamago' };
    expect(() => raids.create(me)).not.toThrow();
    closing.begin();
    expect(() => raids.create(me)).toThrow(GameError);
    raids.dispose();
  });
});

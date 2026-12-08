import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSocketRetry } from './socketRetry';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

function setup() {
  const socket = { active: false, connect: vi.fn() };
  const refresh = vi.fn(() => Promise.resolve());
  return { socket, refresh, retry: createSocketRetry(socket, refresh) };
}

describe('createSocketRetry', () => {
  it('after a refused connection, asks who we are and connects again, waiting longer each time', async () => {
    const { socket, refresh, retry } = setup();
    retry.failed();
    await vi.advanceTimersByTimeAsync(999);
    expect(socket.connect).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(socket.connect).toHaveBeenCalledTimes(1);

    retry.failed();
    await vi.advanceTimersByTimeAsync(1999);
    expect(socket.connect).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(socket.connect).toHaveBeenCalledTimes(2);
  });

  it('leaves it to Socket.IO while it is still retrying by itself', async () => {
    const { socket, retry } = setup();
    socket.active = true;
    retry.failed();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(socket.connect).not.toHaveBeenCalled();
  });

  it('starts again from 1 s after a connection, and never waits over 30 s', async () => {
    const { socket, retry } = setup();
    for (let i = 0; i < 8; i++) {
      retry.failed();
      await vi.advanceTimersByTimeAsync(30_000);
    }
    expect(socket.connect).toHaveBeenCalledTimes(8);
    retry.connected();
    retry.failed();
    await vi.advanceTimersByTimeAsync(1000);
    expect(socket.connect).toHaveBeenCalledTimes(9);
  });

  it('stop() cancels a waiting retry', async () => {
    const { socket, retry } = setup();
    retry.failed();
    retry.stop();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(socket.connect).not.toHaveBeenCalled();
  });
});

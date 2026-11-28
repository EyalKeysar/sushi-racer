import { afterEach, describe, expect, it } from 'vitest';
import type { SrClientSocket } from './socket';
import { serverNow, setClockOffsetForTests, syncClock, toLocalTime } from './clock';

describe('clock', () => {
  afterEach(() => setClockOffsetForTests(0));

  it('uses the offset reported by the server', async () => {
    const fake = {
      emit: (_ev: string, _p: unknown, ack: (r: unknown) => void) =>
        ack({ ok: true, data: { serverNow: Date.now() + 5000 } }),
    } as unknown as SrClientSocket;
    await syncClock(fake);
    expect(serverNow() - Date.now()).toBeGreaterThan(4900);
    expect(serverNow() - Date.now()).toBeLessThan(5100);
    const s = serverNow();
    expect(Math.abs(toLocalTime(s) - Date.now())).toBeLessThan(50);
  });
});

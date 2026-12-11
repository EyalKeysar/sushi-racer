import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { EMOTE_COOLDOWN_MS } from '@sushi/shared';
import { GameError } from '../race/errors';
import { connectClient, createTestServer, emitAck, type TestServer } from '../../test/helpers';
import { createCreateLimits, JOINS_PER_MINUTE } from './createLimits';
import {
  createEmoteGate,
  createEventGate,
  EMOTE_TRIES_PER_SECOND,
  EVENTS_PER_SECOND,
} from './socketThrottle';

describe('S03 – throttles', () => {
  it('lets 40 events a second through and drops the rest until the next second', () => {
    let t = 0;
    const gate = createEventGate('test', EVENTS_PER_SECOND, () => t);
    const passed = Array.from({ length: 50 }, () => gate()).filter(Boolean);
    expect(passed).toHaveLength(EVENTS_PER_SECOND);
    t = 999;
    expect(gate()).toBe(false);
    t = 1000;
    expect(gate()).toBe(true);
  });

  it('refuses an emote inside the cooldown of the last one sent, and allows one after it', () => {
    let t = 0;
    const gate = createEmoteGate(() => t);
    gate.check();
    t = 10;
    gate.check(); // refused emotes start no cooldown
    gate.sent();
    t = 10 + EMOTE_COOLDOWN_MS - 1;
    expect(() => gate.check()).toThrow(GameError);
    t = 10 + EMOTE_COOLDOWN_MS;
    expect(() => gate.check()).not.toThrow();
  });

  it('caps emote tries at 5 a second, refused ones included', () => {
    let t = 0;
    const gate = createEmoteGate(() => t);
    for (let i = 0; i < EMOTE_TRIES_PER_SECOND; i++) gate.check();
    expect(() => gate.check()).toThrow('Slow down a little.');
    t = 1000;
    expect(() => gate.check()).not.toThrow();
  });

  it('refuses the 31st join in a minute and allows it again after', () => {
    let t = 0;
    const limits = createCreateLimits(() => t);
    for (let i = 0; i < JOINS_PER_MINUTE; i++) limits.join('g:a');
    expect(() => limits.join('g:a')).toThrow('Too many tries. Wait a minute.');
    expect(() => limits.join('g:b')).not.toThrow(); // per player
    t = 60_000;
    expect(() => limits.join('g:a')).not.toThrow();
  });

  describe('over sockets', () => {
    let srv: TestServer;
    beforeAll(async () => {
      srv = await createTestServer();
    });
    afterAll(() => srv.close());

    it('counts failed room and raid joins; past the limit the answer is RATE_LIMITED', async () => {
      const { cookie } = await srv.newGuest();
      const s = await connectClient(srv.url, cookie);
      for (let i = 0; i < JOINS_PER_MINUTE / 2; i++) {
        const room = await emitAck(s, 'room:join', { code: 'ZZZZZZ' });
        const raid = await emitAck(s, 'raid:join', { code: 'ZZZZZZ' });
        expect(room.ok || room.error.code).toBe('ROOM_NOT_FOUND');
        expect(raid.ok || raid.error.code).toBe('ROOM_NOT_FOUND');
      }
      const refused = await emitAck(s, 'room:join', { code: 'ZZZZZZ' });
      expect(refused.ok || refused.error.code).toBe('RATE_LIMITED');
      s.close();
    });

    it('a second emote inside the cooldown never reaches the settings or the database', async () => {
      const { cookie } = await srv.newGuest();
      const s = await connectClient(srv.url, cookie);
      const created = await emitAck<{ code: string }>(s, 'room:create', {});
      if (!created.ok) throw new Error(created.error.message);
      await emitAck(s, 'room:join', { code: created.data.code });
      const settings = vi.spyOn(srv.deps.settings, 'get');
      expect((await emitAck(s, 'race:emote', { emoteId: 'hi' })).ok).toBe(true);
      const calls = settings.mock.calls.length;
      expect(calls).toBeGreaterThan(0);
      const second = await emitAck(s, 'race:emote', { emoteId: 'hi' });
      expect(second.ok || second.error.code).toBe('RATE_LIMITED');
      expect(settings.mock.calls.length).toBe(calls);
      settings.mockRestore();
      s.close();
    });

    it('a flood of progress reaches the race 40 times a second', async () => {
      const { cookie } = await srv.newGuest();
      const s = await connectClient(srv.url, cookie);
      const progress = vi.spyOn(srv.manager, 'progress');
      for (let i = 0; i < 100; i++) {
        s.emit('race:progress', { raceId: 'none', committed: 0, progressChars: i });
      }
      // one more after the flood, to know they have all arrived
      await emitAck(s, 'time:sync', { clientNow: Date.now() });
      expect(progress).toHaveBeenCalledTimes(EVENTS_PER_SECOND);
      progress.mockRestore();
      s.close();
    });
  });
});

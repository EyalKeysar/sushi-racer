import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { FinishResultDTO, RaceSnapshot } from '@sushi/shared';
import request from 'supertest';
import { prisma } from '../db';
import { connectClient, createTestServer, emitAck, type TestServer } from '../../test/helpers';

describe('socket handshake', () => {
  let srv: TestServer;
  beforeAll(async () => {
    srv = await createTestServer();
  });
  afterAll(() => srv.close());

  it('rejects a connection without an identity cookie', async () => {
    await expect(connectClient(srv.url, '')).rejects.toThrow('NO_IDENTITY');
  });

  it('connects with a guest cookie and answers time:sync', async () => {
    const { cookie } = await srv.newGuest();
    const s = await connectClient(srv.url, cookie);
    const res = await emitAck<{ serverNow: number }>(s, 'time:sync', { clientNow: Date.now() });
    expect(res.ok).toBe(true);
    if (res.ok) expect(Math.abs(res.data.serverNow - Date.now())).toBeLessThan(1000);
    s.close();
  });

  it('plays a full public race over sockets and stores the results', async () => {
    const fast = await createTestServer({ SR_COUNTDOWN_MS: '200', SR_LOBBY_FILL_MS: '200' });
    try {
      const { cookie, identity } = await fast.newGuest();
      const s = await connectClient(fast.url, cookie);
      const joined = await emitAck<RaceSnapshot>(s, 'queue:join', {});
      expect(joined.ok).toBe(true);
      if (!joined.ok) return;
      const snap = joined.data;
      expect(snap.you).toBe(`g:${identity.id}`);

      // wait for RACING
      await vi.waitFor(
        () => expect(fast.manager.raceOf(`g:${identity.id}`)?.status).toBe('RACING'),
        {
          timeout: 3000,
        },
      );
      const race = fast.manager.raceOf(`g:${identity.id}`)!;
      expect(race.racers).toHaveLength(3);
      const live = await request(fast.app).get('/api/stats/live');
      expect(live.body).toEqual({ racesRunning: 1, racersOnline: 1 });

      s.emit('race:progress', { raceId: snap.raceId, committed: 0, progressChars: 4 });
      await vi.waitFor(() => expect(race.racer(`g:${identity.id}`)!.progressChars).toBe(4));

      await new Promise((r) => setTimeout(r, 300));
      const fin = await emitAck<FinishResultDTO>(s, 'race:finish', {
        raceId: snap.raceId,
        totalKeystrokes: 50,
        correctKeystrokes: 48,
      });
      expect(fin.ok).toBe(true);
      if (fin.ok) {
        expect(fin.data.place).toBeGreaterThanOrEqual(1);
        expect(fin.data.accuracy).toBe(96);
      }

      await vi.waitFor(
        async () => {
          const rows = await prisma.raceResult.findMany({ where: { raceId: snap.raceId } });
          expect(rows).toHaveLength(3);
        },
        { timeout: 3000 },
      );
      s.close();
    } finally {
      await fast.close();
    }
  });

  it('runs the private room events over sockets', async () => {
    const host = await srv.newGuest();
    const friend = await srv.newGuest();
    const a = await connectClient(srv.url, host.cookie);
    const b = await connectClient(srv.url, friend.cookie);

    const created = await emitAck<{ code: string }>(a, 'room:create', {});
    if (!created.ok) throw new Error(created.error.message);
    const { code } = created.data;
    expect((await emitAck(a, 'room:join', { code })).ok).toBe(true);
    expect((await emitAck(b, 'room:join', { code })).ok).toBe(true);

    expect(await emitAck(b, 'room:start', {})).toMatchObject({
      ok: false,
      error: { code: 'NOT_HOST' },
    });
    expect(await emitAck(a, 'room:addBot', {})).toEqual({ ok: true, data: null });
    expect(await emitAck(a, 'room:removeBot', { racerId: 'b:1' })).toEqual({
      ok: true,
      data: null,
    });
    expect(await emitAck(a, 'room:rematch', {})).toMatchObject({
      ok: false,
      error: { code: 'BAD_STATE' },
    });
    expect(await emitAck(a, 'room:start', {})).toEqual({ ok: true, data: null });
    expect(srv.manager.rooms.byCode.get(code)?.status).toBe('COUNTDOWN');
    expect(await emitAck(b, 'room:join', { code: 'NOPE' })).toMatchObject({
      ok: false,
      error: { code: 'ROOM_NOT_FOUND' },
    });
    a.close();
    b.close();
  });

  it('validates room:setRules and applies it for the host', async () => {
    const { cookie } = await srv.newGuest();
    const host = await connectClient(srv.url, cookie);
    const created = await emitAck<{ code: string }>(host, 'room:create', {});
    if (!created.ok) throw new Error('no room');
    await emitAck(host, 'room:join', { code: created.data.code });
    for (const bad of [{}, { suddenDeath: 'yes', fog: null }, { suddenDeath: true, fog: 'DUSK' }]) {
      const res = await emitAck<null>(host, 'room:setRules', bad);
      expect(res).toMatchObject({ ok: false, error: { code: 'VALIDATION' } });
    }
    const ok = await emitAck<null>(host, 'room:setRules', {
      suddenDeath: true,
      fog: 'MIST',
      language: null,
    });
    expect(ok).toEqual({ ok: true, data: null });
    expect(srv.manager.rooms.byCode.get(created.data.code)!.rules).toEqual({
      suddenDeath: true,
      fog: 'MIST',
      language: null,
    });
    host.close();
  });

  it('acks VALIDATION for a bad payload', async () => {
    const { cookie } = await srv.newGuest();
    const s = await connectClient(srv.url, cookie);
    const res = await emitAck(s, 'time:sync', { clientNow: 'nope' });
    expect(res).toEqual({ ok: false, error: { code: 'VALIDATION', message: 'Invalid payload' } });
    s.close();
  });
});

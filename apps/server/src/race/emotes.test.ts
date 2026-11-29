import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mulberry32, type RaceSnapshot } from '@sushi/shared';
import { signedIn } from '../../test/admin';
import {
  connectClient,
  createTestServer,
  emitAck,
  type TestClient,
  type TestServer,
} from '../../test/helpers';
import { prisma } from '../db';
import { botFinished } from './emotes';
import type { Race } from './Race';

type Heard = { racerId: string; emoteId: string };

describe('emotes', () => {
  let server: TestServer;
  const open: TestClient[] = [];
  beforeAll(async () => {
    server = await createTestServer();
  });
  afterAll(async () => {
    for (const c of open) c.disconnect();
    await server.deps.settings.update({ emotesEnabled: true });
    await server.close();
  });

  async function client(cookie: string) {
    const c = await connectClient(server.url, cookie);
    open.push(c);
    const heard: Heard[] = [];
    c.on('race:emote', (e) => heard.push(e));
    return { c, heard };
  }

  /** a room with its host seated, and a spectator watching */
  async function room(hostCookie: string) {
    const host = await client(hostCookie);
    const created = await emitAck<{ code: string }>(host.c, 'room:create', {});
    if (!created.ok) throw new Error(created.error.message);
    const { code } = created.data;
    await emitAck(host.c, 'room:join', { code });
    const watcher = await client((await server.newGuest()).cookie);
    await emitAck<RaceSnapshot>(watcher.c, 'room:join', { code, spectator: true });
    return { host, watcher };
  }

  const send = (c: TestClient, emoteId: string) => emitAck<null>(c, 'race:emote', { emoteId });
  const code = (res: Awaited<ReturnType<typeof send>>) => (res.ok ? 'ok' : res.error.code);

  it('reaches racers and spectators, one per cooldown', async () => {
    const guest = await server.newGuest();
    const { host, watcher } = await room(guest.cookie);
    expect(code(await send(host.c, 'hi'))).toBe('ok');
    const expected = [{ racerId: `g:${guest.identity.id}`, emoteId: 'hi' }];
    await expect.poll(() => watcher.heard).toEqual(expected);
    expect(host.heard).toEqual(expected);
    expect(code(await send(host.c, 'gg'))).toBe('RATE_LIMITED');
    await new Promise((r) => setTimeout(r, 2100));
    expect(code(await send(host.c, 'gg'))).toBe('ok');
  });

  it('is for racers only', async () => {
    const { watcher } = await room((await server.newGuest()).cookie);
    expect(code(await send(watcher.c, 'hi'))).toBe('NOT_IN_RACE');
    const idle = await client((await server.newGuest()).cookie);
    expect(code(await send(idle.c, 'hi'))).toBe('NOT_IN_RACE');
  });

  it('refuses unknown and locked emotes until they are earned', async () => {
    const { user, cookie } = await signedIn('emo');
    const { host } = await room(cookie);
    expect(code(await send(host.c, 'nonsense'))).toBe('VALIDATION');
    expect(code(await send(host.c, 'too-easy'))).toBe('VALIDATION');
    await prisma.unlock.create({ data: { userId: user.id, achievementId: 'untouched' } });
    expect(code(await send(host.c, 'too-easy'))).toBe('ok');
    const guest = await room((await server.newGuest()).cookie);
    expect(code(await send(guest.host.c, 'got-you'))).toBe('VALIDATION');
  });

  it('can be turned off for the whole server', async () => {
    const { host } = await room((await server.newGuest()).cookie);
    await server.deps.settings.update({ emotesEnabled: false });
    const res = await send(host.c, 'hi');
    expect(res).toMatchObject({
      ok: false,
      error: { code: 'FORBIDDEN', message: 'Emotes are turned off.' },
    });
    await server.deps.settings.update({ emotesEnabled: true });
  });

  it('lets a finishing bot say good game, some of the time', async () => {
    const rng = mulberry32(5);
    const sent: unknown[] = [];
    let allowed = true;
    const race = {
      rng,
      racers: [],
      spectators: new Set(['s']),
      emitter: { toSocket: (_: string, __: string, payload: unknown) => sent.push(payload) },
      opts: { emotesAllowed: () => allowed },
    } as unknown as Race;
    const bot = { racerId: 'b:1' } as Race['racers'][number];
    for (let i = 0; i < 200; i++) botFinished(race, bot);
    await new Promise((r) => setTimeout(r, 0));
    expect(sent.length).toBeGreaterThan(30);
    expect(sent.length).toBeLessThan(90);
    expect(sent[0]).toEqual({ racerId: 'b:1', emoteId: 'gg' });
    sent.length = 0;
    allowed = false;
    for (let i = 0; i < 50; i++) botFinished(race, bot);
    await new Promise((r) => setTimeout(r, 0));
    expect(sent).toEqual([]);
  });
});

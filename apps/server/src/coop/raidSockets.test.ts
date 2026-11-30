import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { RaidSnapshot } from '@sushi/shared';
import { signedIn } from '../../test/admin';
import {
  connectClient,
  createTestServer,
  emitAck,
  type TestClient,
  type TestServer,
} from '../../test/helpers';
import { prisma } from '../db';

describe('raids over sockets', () => {
  let server: TestServer;
  const open: TestClient[] = [];
  beforeAll(async () => {
    server = await createTestServer();
  });
  afterAll(async () => {
    for (const c of open) c.disconnect();
    await server.close();
  });

  async function player(cookie: string) {
    const c = await connectClient(server.url, cookie);
    open.push(c);
    const states: RaidSnapshot[] = [];
    const unlocked: string[] = [];
    c.on('raid:state', (s) => states.push(s));
    c.on('achievement:unlocked', (p) => unlocked.push(...p.ids));
    return { c, states, unlocked, latest: () => states.at(-1)! };
  }

  it('plays from the lobby to a saved result with achievements', async () => {
    const account = await signedIn('raid');
    const guest = await server.newGuest();
    const host = await player(account.cookie);
    const friend = await player(guest.cookie);
    const created = await emitAck<{ code: string }>(host.c, 'raid:create', {});
    if (!created.ok) throw new Error(created.error.message);
    const { code } = created.data;
    await emitAck(host.c, 'raid:join', { code });
    const joined = await emitAck<RaidSnapshot>(friend.c, 'raid:join', { code });
    expect(joined.ok && joined.data.you).toBe(`g:${guest.identity.id}`);

    expect(await emitAck(friend.c, 'raid:start', {})).toMatchObject({
      ok: false,
      error: { code: 'NOT_HOST' },
    });
    expect((await emitAck(host.c, 'raid:start', {})).ok).toBe(true);
    await expect.poll(() => friend.latest().status).toBe('FIGHT');
    const { raidId, maxHp } = friend.latest();

    const heard: unknown[] = [];
    host.c.on('race:emote', (e) => heard.push(e));
    expect((await emitAck(friend.c, 'race:emote', { emoteId: 'hi' })).ok).toBe(true);
    expect(await emitAck(friend.c, 'race:emote', { emoteId: 'gg' })).toMatchObject({
      error: { code: 'RATE_LIMITED' },
    });
    await expect.poll(() => heard).toEqual([{ racerId: `g:${guest.identity.id}`, emoteId: 'hi' }]);

    friend.c.emit('raid:word', { raidId, length: 99 }); // too long: dropped
    friend.c.emit('raid:word', { raidId, length: 5 });
    await expect.poll(() => host.latest().hp).toBe(maxHp - 5);
    expect(await emitAck(host.c, 'raid:task', { raidId, taskId: 'nope' })).toMatchObject({
      ok: false,
      error: { code: 'BAD_STATE' },
    });

    for (let i = 0; i < Math.ceil(maxHp / 20); i++) {
      host.c.emit('raid:word', { raidId, length: 20 });
    }
    await expect.poll(() => friend.latest().status).toBe('WON');
    await expect
      .poll(() => prisma.gameResult.count({ where: { game: 'RAID', userId: account.user.id } }))
      .toBe(1);
    const saved = await prisma.gameResult.findFirstOrThrow({
      where: { game: 'RAID', guestId: guest.identity.id },
    });
    expect(saved.score).toBe(1);
    expect(JSON.parse(saved.meta)).toEqual({
      damage: 5,
      saves: 0,
      revives: 0,
      downed: false,
      teamDowned: false,
    });
    await expect.poll(() => host.unlocked.sort()).toEqual(['chef-down', 'no-crumbs']);

    expect((await emitAck(host.c, 'raid:rematch', {})).ok).toBe(true);
    await expect.poll(() => friend.latest().status).toBe('LOBBY');
    friend.c.disconnect();
    await expect.poll(() => host.latest().players[1]!.connected).toBe(false);
    expect((await emitAck(host.c, 'raid:leave', {})).ok).toBe(true);
  });
});

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { RaceSnapshot } from '@sushi/shared';
import { signedIn } from '../../../test/admin';
import { connectClient, createTestServer, emitAck, type TestServer } from '../../../test/helpers';
import { prisma } from '../../db';

describe('wardrobe API', () => {
  let server: TestServer;
  beforeAll(async () => {
    server = await createTestServer();
  });
  afterAll(() => server.close());

  const wear = (cookie: string, loadout: object) =>
    request(server.app).post('/api/me/loadout').set('Cookie', cookie).send({ loadout });
  const me = async (cookie: string) =>
    (await request(server.app).get('/api/me').set('Cookie', cookie)).body.identity;
  const unlock = (userId: string, achievementId: string) =>
    prisma.unlock.create({ data: { userId, achievementId } });

  it('needs an account', async () => {
    const { cookie } = await server.newGuest();
    expect((await wear(cookie, {})).status).toBe(401);
  });

  it('refuses what you have not unlocked, and what does not exist', async () => {
    const { user, cookie } = await signedIn('wear');
    const locked = await wear(cookie, { skin: 'dragon-roll' });
    expect(locked.status).toBe(403);
    expect(locked.body.error).toMatchObject({
      code: 'FORBIDDEN',
      message: "You haven't unlocked that yet.",
    });
    await unlock(user.id, 'quick-roll');
    for (const bad of [{ skin: 'banana' }, { hat: 'crown' }, { skin: 'jade' }, { skin: 7 }]) {
      expect((await wear(cookie, bad)).status).toBe(400);
    }
    expect((await wear(cookie, { skin: 'dragon-roll', plate: 'green' })).status).toBe(403);
    expect((await me(cookie)).cosmetics).toBeUndefined();
  });

  it('saves what you wear and takes it off again', async () => {
    const { user, cookie } = await signedIn('wear');
    await unlock(user.id, 'quick-roll');
    await unlock(user.id, 'first-bite');
    const loadout = { skin: 'dragon-roll', plate: 'green' };
    const res = await wear(cookie, loadout);
    expect(res.body.identity.cosmetics).toEqual(loadout);
    expect((await me(cookie)).cosmetics).toEqual(loadout);
    expect((await wear(cookie, {})).status).toBe(200);
    expect((await me(cookie)).cosmetics).toBeUndefined();
  });

  it('ignores a stored loadout that makes no sense', async () => {
    const { user, cookie } = await signedIn('wear');
    for (const stored of ['nonsense', '{"skin":"banana"}', '[]']) {
      await prisma.user.update({ where: { id: user.id }, data: { loadout: stored } });
      expect((await me(cookie)).cosmetics).toBeUndefined();
    }
  });

  it('shows your looks to the others in a race', async () => {
    const host = await signedIn('wear');
    await unlock(host.user.id, 'quick-roll');
    await wear(host.cookie, { skin: 'dragon-roll' });
    const a = await connectClient(server.url, host.cookie);
    const created = await emitAck<{ code: string }>(a, 'room:create', {});
    if (!created.ok) throw new Error(created.error.message);
    const { code } = created.data;
    await emitAck(a, 'room:join', { code });
    await emitAck(a, 'room:addBot', {});

    const guest = await server.newGuest();
    const b = await connectClient(server.url, guest.cookie);
    const joined = await emitAck<RaceSnapshot>(b, 'room:join', { code });
    if (!joined.ok) throw new Error(joined.error.message);
    const byId = new Map(joined.data.racers.map((r) => [r.racerId, r]));
    expect(byId.get(`u:${host.user.id}`)!.cosmetics).toEqual({ skin: 'dragon-roll' });
    expect(byId.get(`g:${guest.identity.id}`)).not.toHaveProperty('cosmetics');
    expect(joined.data.racers.find((r) => r.isBot)).not.toHaveProperty('cosmetics');
    a.disconnect();
    b.disconnect();
  });
});

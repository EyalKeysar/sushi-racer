import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';
import { createApp } from '../../app';
import { getSessionUser, hashToken } from '../../auth/sessions';
import { prisma } from '../../db';
import type { Deps } from '../../deps';
import { makeDeps } from '../../../test/helpers';

const PASSWORD = 'test-password-1';
const DAY = 24 * 60 * 60 * 1000;
let n = 0;
const uniqueName = () => `user_${process.pid}_${n++}`.slice(0, 20);

describe('accounts', () => {
  let deps: Deps;
  let app: Express;
  beforeAll(async () => {
    deps = await makeDeps();
  });
  beforeEach(() => {
    app = createApp(deps); // fresh rate limiters
  });

  const signup = (agent: ReturnType<typeof request.agent>, body: Record<string, unknown>) =>
    agent.post('/api/auth/signup').send(body);

  it('signs up, sets the session cookie and keeps the guest sushi', async () => {
    const agent = request.agent(app);
    await agent.patch('/api/me').send({ sushi: 'inari' });
    const username = uniqueName();
    const res = await signup(agent, { username, password: PASSWORD });
    expect(res.status).toBe(201);
    expect(res.body.identity).toMatchObject({
      kind: 'user',
      displayName: username,
      sushi: 'inari',
    });
    expect(res.body.claimedResults).toBe(0);
    const cookies = String(res.headers['set-cookie']);
    expect(cookies).toMatch(/sr_session=.+HttpOnly.+SameSite=Lax/);
    expect(cookies).toMatch(/sr_guest=;/);
    const me = await agent.get('/api/me');
    expect(me.body.identity).toEqual(res.body.identity);
    const row = await prisma.user.findUniqueOrThrow({
      where: { usernameLower: username.toLowerCase() },
    });
    expect(row.passwordHash).not.toContain(PASSWORD);
  });

  it('moves the guest’s practice results to the new account (E19)', async () => {
    const agent = request.agent(app);
    const guest = (await agent.get('/api/me')).body.identity;
    for (let i = 0; i < 2; i++) {
      await agent.post('/api/practice/results').send({
        passageId: 'thoreau-walden-1',
        durationMs: 60000,
        totalKeystrokes: 212,
        correctKeystrokes: 212,
      });
    }
    const username = uniqueName();
    const res = await signup(agent, { username, password: PASSWORD, sushi: 'tamago' });
    expect(res.body.claimedResults).toBe(2);
    expect(res.body.identity.sushi).toBe('tamago');
    const rows = await prisma.raceResult.findMany({ where: { userId: res.body.identity.id } });
    expect(rows.map((r) => [r.guestId, r.displayName])).toEqual([
      [null, username],
      [null, username],
    ]);
    const claimed = await prisma.guest.findUniqueOrThrow({ where: { id: guest.id } });
    expect(claimed.claimedByUserId).toBe(res.body.identity.id);
    // the claimed guest cookie no longer identifies anyone
    const stale = await request(app).get('/api/me').set('Cookie', `sr_guest=${guest.id}`);
    expect(stale.body.identity.id).not.toBe(guest.id);
  });

  it('moves the guest’s game results to the new account', async () => {
    const agent = request.agent(app);
    const guest = (await agent.get('/api/me')).body.identity;
    await agent
      .post('/api/games/results')
      .send({ game: 'ENDLESS', score: 12, durationMs: 12_000, meta: { chars: 30 } });
    const res = await signup(agent, { username: uniqueName(), password: PASSWORD });
    const rows = await prisma.gameResult.findMany({ where: { userId: res.body.identity.id } });
    expect(rows.map((r) => [r.score, r.guestId])).toEqual([[12, null]]);
    expect(await prisma.gameResult.count({ where: { guestId: guest.id } })).toBe(0);
  });

  it('rejects invalid, reserved and taken usernames, and short passwords', async () => {
    const username = uniqueName();
    await signup(request.agent(app), { username, password: PASSWORD });
    const dup = await signup(request.agent(app), {
      username: username.toUpperCase(),
      password: PASSWORD,
    });
    expect(dup.status).toBe(409);
    expect(dup.body.error).toMatchObject({ code: 'USERNAME_TAKEN', message: 'Username taken' });

    for (const bad of ['Admin', 'GuestKing']) {
      const res = await signup(request.agent(app), { username: bad, password: PASSWORD });
      expect(res.status).toBe(400);
      expect(res.body.error.fields.username).toBe("That username isn't available");
    }
    const res = await signup(request.agent(app), { username: 'a b', password: 'short' });
    expect(res.status).toBe(400);
    expect(res.body.error.fields).toEqual({
      username: 'Username must be 3–20 letters, numbers or _',
      password: 'Password must be at least 8 characters',
    });
  });

  it('limits successful signups to 5 per 10 minutes per address', async () => {
    for (let i = 0; i < 5; i++) {
      const res = await signup(request.agent(app), { username: uniqueName(), password: PASSWORD });
      expect(res.status).toBe(201);
    }
    const sixth = await signup(request.agent(app), {
      username: uniqueName(),
      password: PASSWORD,
    });
    expect(sixth.status).toBe(429);
    expect(sixth.body.error.code).toBe('RATE_LIMITED');
  });

  it('logs in case-insensitively and rejects bad credentials identically', async () => {
    const username = uniqueName();
    await signup(request.agent(app), { username, password: PASSWORD });
    const agent = request.agent(app);
    const ok = await agent
      .post('/api/auth/login')
      .send({ username: username.toUpperCase(), password: PASSWORD });
    expect(ok.status).toBe(200);
    expect((await agent.get('/api/me')).body.identity.displayName).toBe(username);

    for (const body of [
      { username, password: 'wrong-password' },
      { username: 'nobody_here', password: PASSWORD },
    ]) {
      const res = await request(app).post('/api/auth/login').send(body);
      expect(res.status).toBe(401);
      expect(res.body.error).toEqual({
        code: 'BAD_CREDENTIALS',
        message: 'Wrong username or password',
      });
    }
  });

  it('blocks the 11th failed login', async () => {
    const attempt = () =>
      request(app).post('/api/auth/login').send({ username: 'target', password: 'nope-nope' });
    for (let i = 0; i < 10; i++) expect((await attempt()).status).toBe(401);
    const blocked = await attempt();
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.message).toBe('Too many attempts. Try again in a few minutes.');
  });

  it('logout ends the session and the next visit is a fresh guest', async () => {
    const agent = request.agent(app);
    const first = (await agent.get('/api/me')).body.identity;
    const up = await signup(agent, { username: uniqueName(), password: PASSWORD });
    const token = /sr_session=([^;]+)/.exec(String(up.headers['set-cookie']))![1]!;
    const out = await agent.post('/api/auth/logout').send({});
    expect(out.status).toBe(204);
    expect(await prisma.session.findUnique({ where: { tokenHash: hashToken(token) } })).toBeNull();
    const after = (await agent.get('/api/me')).body.identity;
    expect(after.kind).toBe('guest');
    expect(after.id).not.toBe(first.id);
    // the old token is dead even if replayed
    const replay = await request(app).get('/api/me').set('Cookie', `sr_session=${token}`);
    expect(replay.body.identity.kind).toBe('guest');
  });

  it('expires sessions and slides the expiry when under 15 days remain', async () => {
    const up = await signup(request.agent(app), { username: uniqueName(), password: PASSWORD });
    const token = /sr_session=([^;]+)/.exec(String(up.headers['set-cookie']))![1]!;
    const now = Date.now();
    expect((await getSessionUser(prisma, token, now))?.extended).toBe(false);
    expect((await getSessionUser(prisma, token, now + 16 * DAY))?.extended).toBe(true);
    // extended from day 16, so still valid on day 40, gone long after
    expect(await getSessionUser(prisma, token, now + 40 * DAY)).not.toBeNull();
    expect(await getSessionUser(prisma, token, now + 200 * DAY)).toBeNull();
  });
});

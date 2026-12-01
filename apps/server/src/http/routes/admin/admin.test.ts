import { mkdtempSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import type { RaceSnapshot, ServerNotice } from '@sushi/shared';
import { createApp } from '../../../app';
import { prisma } from '../../../db';
import { seedPassages } from '../../../scripts/seedPassages';
import { signedIn, signedInAdmin } from '../../../../test/admin';
import { createResult } from '../../../../test/fixtures';
import {
  connectClient,
  createTestServer,
  emitAck,
  type TestClient,
  type TestServer,
} from '../../../../test/helpers';

const ROUTES: Array<['get' | 'post', string]> = [
  ['get', '/api/admin/live'],
  ['post', '/api/admin/races/x/end'],
  ['post', '/api/admin/races/x/kick'],
  ['post', '/api/admin/notice'],
  ['post', '/api/admin/notice/clear'],
  ['get', '/api/admin/users'],
  ['post', '/api/admin/users/x/password'],
  ['post', '/api/admin/users/x/signout'],
  ['post', '/api/admin/users/x/rename'],
  ['post', '/api/admin/users/x/delete'],
  ['get', '/api/admin/passages'],
  ['post', '/api/admin/passages/x/disabled'],
  ['get', '/api/admin/settings'],
  ['post', '/api/admin/settings'],
  ['get', '/api/admin/server'],
  ['post', '/api/admin/backup'],
];

const nextError = (s: TestClient) =>
  new Promise<{ code: string; message: string }>((resolve) => s.once('race:error', resolve));

describe('admin API', () => {
  let ts: TestServer;
  let admin: Awaited<ReturnType<typeof signedInAdmin>>;
  const backups = mkdtempSync(path.join(tmpdir(), 'sr-backups-'));
  const clients: TestClient[] = [];

  beforeAll(async () => {
    ts = await createTestServer({ SR_BACKUP_DIR: backups, SR_COUNTDOWN_MS: '100' });
    admin = await signedInAdmin();
  });
  afterAll(async () => {
    for (const c of clients) c.close();
    await ts.close();
    rmSync(backups, { recursive: true, force: true });
    await prisma.setting.deleteMany();
  });

  const get = (url: string, cookie = admin.cookie) =>
    request(ts.app).get(url).set('Cookie', cookie);
  const post = (url: string, body: object = {}, cookie = admin.cookie) =>
    request(ts.app).post(url).set('Cookie', cookie).send(body);

  async function connect(cookie: string) {
    const s = await connectClient(ts.url, cookie);
    clients.push(s);
    return s;
  }

  /** a room with the host and a friend seated */
  async function room() {
    const [a, b] = [await ts.newGuest(), await ts.newGuest()];
    const [host, friend] = [await connect(a.cookie), await connect(b.cookie)];
    const created = await emitAck<{ code: string }>(host, 'room:create', {});
    if (!created.ok) throw new Error('no room');
    const { code } = created.data;
    await emitAck<RaceSnapshot>(host, 'room:join', { code });
    await emitAck<RaceSnapshot>(friend, 'room:join', { code });
    const race = ts.manager.rooms.byCode.get(code)!;
    return { host, friend, race, code, friendId: `g:${b.identity.id}` };
  }

  it('hides every route from guests and players', async () => {
    const player = await signedIn('pleb');
    for (const [method, url] of ROUTES) {
      for (const cookie of ['', player.cookie]) {
        const res = method === 'get' ? await get(url, cookie) : await post(url, {}, cookie);
        expect(res.status, `${method} ${url}`).toBe(404);
        expect(res.body.error).toEqual({ code: 'NOT_FOUND', message: 'Not found' });
      }
    }
    expect(await prisma.auditLog.count()).toBe(0);
  });

  it('lists live races and kicks a racer', async () => {
    const { friend, race, friendId, code } = await room();
    const live = (await get('/api/admin/live')).body;
    const listed = live.races.find((r: { roomCode: string }) => r.roomCode === code);
    expect(listed).toMatchObject({
      channelId: race.channelId,
      mode: 'PRIVATE',
      status: 'WAITING',
      rules: { suddenDeath: false, fog: null, language: null },
      spectators: 0,
    });
    expect(listed.racers).toHaveLength(2);
    expect(listed.racers[1]).toMatchObject({
      racerId: friendId,
      isBot: false,
      connected: true,
      progressPct: 0,
    });

    const told = nextError(friend);
    const res = await post(`/api/admin/races/${race.channelId}/kick`, { racerId: friendId });
    expect(res.status).toBe(200);
    expect(await told).toEqual({
      code: 'KICKED',
      message: 'An admin removed you from this race.',
    });
    expect(race.racer(friendId)).toBeUndefined();
    expect(ts.manager.racerIndex.has(friendId)).toBe(false);
    expect([...ts.manager.socketIndex.keys()]).not.toContain(friend.id);
    const again = await post(`/api/admin/races/${race.channelId}/kick`, { racerId: friendId });
    expect(again.status).toBe(404);
    expect((await post('/api/admin/races/nope/kick', { racerId: friendId })).status).toBe(404);
  });

  it('closes a waiting room and tells everyone', async () => {
    const { host, friend, race, code } = await room();
    const told = Promise.all([nextError(host), nextError(friend)]);
    expect((await post(`/api/admin/races/${race.channelId}/end`)).status).toBe(200);
    for (const e of await told) {
      expect(e).toEqual({ code: 'ROOM_CLOSED', message: 'An admin closed this race.' });
    }
    expect(ts.manager.rooms.byCode.has(code)).toBe(false);
    expect(ts.manager.racesByChannel.has(race.channelId)).toBe(false);
  });

  it('ends a running race with results', async () => {
    const { host, race } = await room();
    await emitAck(host, 'room:start', {});
    await vi.waitFor(() => expect(race.status).toBe('RACING'));
    const finished = new Promise<RaceSnapshot>((resolve) =>
      host.on('race:state', (s) => s.status === 'FINISHED' && resolve(s)),
    );
    await post(`/api/admin/races/${race.channelId}/end`);
    expect((await finished).racers.every((r) => r.status === 'DNF')).toBe(true);
    expect(ts.manager.racesByChannel.has(race.channelId)).toBe(true);
    await vi.waitFor(async () =>
      expect(await prisma.race.findUnique({ where: { id: race.raceId } })).not.toBeNull(),
    );
  });

  it('broadcasts a notice to everyone, including later arrivals, and clears it', async () => {
    const { cookie } = await ts.newGuest();
    const early = await connect(cookie);
    const got = (s: TestClient) =>
      new Promise<ServerNotice | null>((resolve) => s.once('server:notice', resolve));
    for (const bad of [
      {},
      { message: '  ', minutes: 5 },
      { message: 'x'.repeat(201), minutes: 5 },
      { message: 'hi', minutes: 0 },
      { message: 'hi', minutes: 121 },
    ]) {
      expect((await post('/api/admin/notice', bad)).status).toBe(400);
    }
    const first = got(early);
    await post('/api/admin/notice', { message: 'Final in 5 minutes', minutes: 5 });
    const notice = await first;
    expect(notice).toMatchObject({ message: 'Final in 5 minutes' });
    expect(notice!.expiresAt - Date.now()).toBeGreaterThan(4 * 60_000);
    expect((await get('/api/admin/live')).body.notice).toEqual(notice);

    // the server sends the notice on arrival, so listen before the connection opens
    let greeting!: Promise<ServerNotice | null>;
    const late = await connectClient(ts.url, cookie, (s) => {
      greeting = got(s);
    });
    clients.push(late);
    expect(await greeting).toEqual(notice);

    const cleared = got(early);
    await post('/api/admin/notice/clear');
    expect(await cleared).toBeNull();
    expect((await get('/api/admin/live')).body.notice).toBeNull();
  });

  it('lists players in pages and filters them', async () => {
    const someone = await signedIn('findme');
    await createResult({ userId: someone.user.id, wpm: 50 });
    const res = await get(`/api/admin/users?q=${someone.user.username.toUpperCase()}`);
    expect(res.body).toEqual({
      total: 1,
      users: [
        {
          id: someone.user.id,
          username: someone.user.username,
          role: 'player',
          createdAt: someone.user.createdAt.toISOString(),
          races: 1,
        },
      ],
    });
    expect(JSON.stringify(res.body)).not.toContain('passwordHash');
    const page = await get('/api/admin/users?page=1000');
    expect(page.body.users).toEqual([]);
    expect(page.body.total).toBeGreaterThan(0);
    expect((await get('/api/admin/users?page=0')).status).toBe(400);
  });

  it('resets a password and signs a player out, dropping their connections', async () => {
    const target = await signedIn('reset');
    const socket = await connect(target.cookie);
    const dropped = new Promise<string>((resolve) => socket.once('disconnect', resolve));
    const url = `/api/admin/users/${target.user.id}/password`;
    expect((await post(url, { password: 'short' })).status).toBe(400);
    expect((await post(url, { password: 'brand-new-password' })).status).toBe(200);
    expect(await dropped).toBe('io server disconnect');
    expect(await prisma.session.count({ where: { userId: target.user.id } })).toBe(0);
    const login = await post(
      '/api/auth/login',
      { username: target.user.username, password: 'brand-new-password' },
      '',
    );
    expect(login.status).toBe(200);
    expect((await post(`/api/admin/users/${target.user.id}/signout`)).status).toBe(200);
    expect(await prisma.session.count({ where: { userId: target.user.id } })).toBe(0);
    expect((await post('/api/admin/users/missing/signout')).status).toBe(404);
  });

  it('renames with the sign-up rules', async () => {
    const a = await signedIn('ren');
    const b = await signedIn('ren');
    const url = `/api/admin/users/${a.user.id}/rename`;
    expect((await post(url, { username: 'no spaces' })).status).toBe(400);
    expect((await post(url, { username: 'admin' })).status).toBe(400);
    const clash = await post(url, { username: b.user.username.toUpperCase() });
    expect([clash.status, clash.body.error.code]).toEqual([409, 'USERNAME_TAKEN']);
    expect((await post(url, { username: 'Fresh_Name_1' })).status).toBe(200);
    expect(
      await prisma.user.findUnique({ where: { usernameLower: 'fresh_name_1' } }),
    ).toMatchObject({ id: a.user.id, username: 'Fresh_Name_1' });
  });

  it('deletes an account but keeps its results', async () => {
    const target = await signedIn('gone');
    await createResult({ userId: target.user.id, wpm: 66 });
    const url = `/api/admin/users/${target.user.id}/delete`;
    expect((await post(url, { confirmUsername: 'someone_else' })).status).toBe(400);
    const self = await post(`/api/admin/users/${admin.user.id}/delete`, {
      confirmUsername: admin.user.username,
    });
    expect([self.status, self.body.error.code]).toEqual([409, 'BAD_STATE']);

    // seated in a live race while being deleted
    const socket = await connect(target.cookie);
    const created = await emitAck<{ code: string }>(socket, 'room:create', {});
    if (!created.ok) throw new Error('no room');
    await emitAck(socket, 'room:join', { code: created.data.code });
    const race = ts.manager.rooms.byCode.get(created.data.code)!;

    expect((await post(url, { confirmUsername: target.user.username })).status).toBe(200);
    expect(await prisma.user.findUnique({ where: { id: target.user.id } })).toBeNull();
    const kept = await prisma.raceResult.findMany({ where: { wpm: 66, userId: null } });
    expect(kept).toHaveLength(1);
    expect(race.racers.every((r) => r.identity?.id !== target.user.id)).toBe(true);
  });

  it('switches passages off, but never the last one', async () => {
    const list = (await get('/api/admin/passages?q=walden')).body;
    expect(list.total).toBeGreaterThan(0);
    const one = list.passages[0];
    expect(one).toMatchObject({ kind: 'prose', source: 'builtin', active: true, disabled: false });
    expect((await post(`/api/admin/passages/${one.id}/disabled`, { disabled: true })).status).toBe(
      200,
    );
    expect(ts.deps.passages.getById(one.id)).toBeUndefined();
    await post(`/api/admin/passages/${one.id}/disabled`, { disabled: false });
    expect(ts.deps.passages.getById(one.id)).toBeDefined();

    // leave exactly one playable passage
    await prisma.passage.updateMany({ where: { id: { not: one.id } }, data: { disabled: true } });
    const last = await post(`/api/admin/passages/${one.id}/disabled`, { disabled: true });
    expect(last.status).toBe(409);
    expect(last.body.error).toEqual({
      code: 'BAD_STATE',
      message: 'At least one passage must stay on.',
    });
    await prisma.passage.updateMany({ data: { disabled: false } });
    await seedPassages(prisma);
    await ts.deps.passages.reload();
    expect((await post('/api/admin/passages/nope/disabled', { disabled: true })).status).toBe(404);
  });

  it('reads and changes settings, reports the server and writes backups', async () => {
    expect((await post('/api/admin/settings', { nonsense: true })).status).toBe(400);
    expect((await post('/api/admin/settings', { studioAccess: 'everyone' })).status).toBe(400);
    const changed = await post('/api/admin/settings', { emotesEnabled: false });
    expect(changed.body).toMatchObject({ emotesEnabled: false, registrationOpen: true });
    expect((await get('/api/admin/settings')).body).toEqual(changed.body);

    const first = await post('/api/admin/backup');
    const second = await post('/api/admin/backup');
    expect(first.status).toBe(200);
    expect(path.dirname(first.body.file)).toBe(backups);
    expect(second.body.file).not.toBe(first.body.file);
    expect(statSync(first.body.file).size).toBeGreaterThan(1000);

    const info = (await get('/api/admin/server')).body;
    expect(info.version).toBe('1.0.0');
    expect(info.dbBytes).toBeGreaterThan(1000);
    expect(info.uptimeSec).toBeGreaterThanOrEqual(0);
    expect(info.audit[0]).toMatchObject({
      action: 'backup',
      admin: admin.user.username,
      target: second.body.file,
    });
    const actions = new Set(info.audit.map((a: { action: string }) => a.action));
    for (const action of ['race.kick', 'race.end', 'notice.send', 'user.delete', 'backup']) {
      expect(actions).toContain(action);
    }
  });

  it('has no live routes without the live services', async () => {
    const app = createApp(ts.deps);
    const res = await request(app).get('/api/admin/live').set('Cookie', admin.cookie);
    expect(res.status).toBe(404);
    const users = await request(app).get('/api/admin/users').set('Cookie', admin.cookie);
    expect(users.status).toBe(200);
  });
});

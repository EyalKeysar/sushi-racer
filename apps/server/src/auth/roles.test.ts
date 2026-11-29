import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import express from 'express';
import request from 'supertest';
import { DEFAULT_SETTINGS } from '@sushi/shared';
import { createApp } from '../app';
import { prisma } from '../db';
import type { Deps } from '../deps';
import { cookieParserFor, signedIn } from '../../test/admin';
import { createUser } from '../../test/fixtures';
import { makeDeps } from '../../test/helpers';
import { errorHandler } from '../http/errors';
import { promoteAdmin } from '../scripts/promote';
import { createSettings } from '../settings/settings';
import { requireAdmin } from './requireAdmin';

const run = promisify(execFile);
const serverDir = fileURLToPath(new URL('../..', import.meta.url));

describe('roles and settings', () => {
  let deps: Deps;
  beforeAll(async () => {
    deps = await makeDeps();
  });
  afterAll(async () => {
    await prisma.setting.deleteMany();
  });

  it('promotes an account from the command line', async () => {
    const user = await createUser('boss');
    expect(user.role).toBe('player');
    const script = (name: string) =>
      run('npx', ['tsx', 'src/scripts/promoteAdmin.ts', name], {
        cwd: serverDir,
        env: process.env,
        shell: true,
      });
    const { stdout } = await script(user.username.toUpperCase());
    expect(stdout.trim()).toBe(`${user.username} is now an admin`);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).role).toBe('admin');
    await expect(script('nobody_here')).rejects.toMatchObject({
      stderr: expect.stringContaining('No user named nobody_here'),
    });
  }, 30_000);

  it('hides admin routes from guests and players', async () => {
    const app = express();
    app.use(cookieParserFor(deps));
    app.get('/secret', requireAdmin(deps), (_req, res) => void res.json({ ok: true }));
    app.use(errorHandler);

    const player = await signedIn('player');
    const admin = await signedIn('admin');
    await promoteAdmin(prisma, admin.user.username);

    for (const cookie of ['', player.cookie]) {
      const res = await request(app).get('/secret').set('Cookie', cookie);
      expect(res.status).toBe(404);
      expect(res.body.error).toEqual({ code: 'NOT_FOUND', message: 'Not found' });
    }
    expect((await request(app).get('/secret').set('Cookie', admin.cookie)).body).toEqual({
      ok: true,
    });
  });

  it('tells the web app who is an admin', async () => {
    const app = createApp(deps);
    const me = await signedIn('me');
    const before = await request(app).get('/api/me').set('Cookie', me.cookie);
    expect(before.body.isAdmin).toBe(false);
    await promoteAdmin(prisma, me.user.username);
    const after = await request(app).get('/api/me').set('Cookie', me.cookie);
    expect(after.body).toMatchObject({ isAdmin: true, identity: { id: me.user.id } });
    expect((await request(app).get('/api/me')).body.isAdmin).toBe(false);
  });

  it('keeps settings across restarts and ignores unreadable values', async () => {
    const settings = createSettings(prisma);
    expect(await settings.get()).toEqual(DEFAULT_SETTINGS);
    expect(await settings.update({ studioAccess: 'accounts' })).toEqual({
      ...DEFAULT_SETTINGS,
      studioAccess: 'accounts',
    });
    expect((await createSettings(prisma).get()).studioAccess).toBe('accounts');

    await prisma.setting.update({ where: { key: 'studioAccess' }, data: { value: '"nobody"' } });
    await prisma.setting.create({ data: { key: 'registrationOpen', value: 'not json' } });
    await prisma.setting.create({ data: { key: 'unknown', value: 'true' } });
    expect(await createSettings(prisma).get()).toEqual(DEFAULT_SETTINGS);
    await prisma.setting.deleteMany();
  });

  it('serves the settings and refuses sign-ups while closed', async () => {
    const own = await makeDeps();
    const app = createApp(own);
    expect((await request(app).get('/api/settings')).body).toEqual(DEFAULT_SETTINGS);
    await own.settings.update({ registrationOpen: false });
    const res = await request(app)
      .post('/api/auth/signup')
      .send({ username: 'late_comer', password: 'test-password-1' });
    expect(res.status).toBe(403);
    expect(res.body.error).toEqual({
      code: 'FORBIDDEN',
      message: 'Sign-ups are closed on this server.',
    });
    expect(await prisma.user.findUnique({ where: { usernameLower: 'late_comer' } })).toBeNull();
    await own.settings.update({ registrationOpen: true });
  });
});

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';
import { createApp } from '../../app';
import { prisma } from '../../db';
import type { Deps } from '../../deps';
import { seedPassages } from '../../scripts/seedPassages';
import { signedIn, signedInAdmin } from '../../../test/admin';
import { makeDeps } from '../../../test/helpers';

const TEXT = (n: number) =>
  `Passage ${n} of the import says that the chef keeps a very tidy counter, ` +
  'and that every plate on the belt is counted twice before the doors open in the morning.';

describe('passage studio', () => {
  let deps: Deps;
  let app: Express;
  let admin: Awaited<ReturnType<typeof signedInAdmin>>;
  let writer: Awaited<ReturnType<typeof signedIn>>;

  beforeAll(async () => {
    deps = await makeDeps();
    app = createApp(deps);
    admin = await signedInAdmin();
    writer = await signedIn('writer');
  });
  afterAll(async () => {
    await prisma.setting.deleteMany();
    await prisma.passage.updateMany({ data: { disabled: false } });
    await prisma.race.deleteMany({ where: { passage: { source: 'studio' } } });
    await prisma.passage.deleteMany({ where: { source: 'studio' } });
  });

  const get = (url: string, cookie = admin.cookie) => request(app).get(url).set('Cookie', cookie);
  const post = (url: string, body: object, cookie = admin.cookie) =>
    request(app).post(url).set('Cookie', cookie).send(body);
  const publish = (texts: string[], cookie = admin.cookie) =>
    post(
      '/api/studio/publish',
      { title: 'Menu', author: 'Chef', year: 2026, passages: texts.map((text) => ({ text })) },
      cookie,
    );
  const open = (studioAccess: 'admins' | 'accounts') => deps.settings.update({ studioAccess });

  it('is for admins, and for accounts only when the settings allow it', async () => {
    await open('admins');
    expect((await get('/api/studio/mine', '')).status).toBe(404);
    expect((await get('/api/studio/mine', writer.cookie)).status).toBe(404);
    expect((await get('/api/studio/mine')).status).toBe(200);
    expect((await publish([TEXT(1)], writer.cookie)).status).toBe(404);
    await open('accounts');
    expect((await get('/api/studio/mine', writer.cookie)).status).toBe(200);
    expect((await get('/api/studio/mine', '')).status).toBe(404); // guests never
  });

  it('previews an import: header removed, text cleaned, difficulty rated', async () => {
    const raw = [
      'Header',
      '*** START OF THIS BOOK ***',
      `“${TEXT(1)}” ${TEXT(2)}`,
      '*** END OF THIS BOOK ***',
      'Licence',
    ].join('\r\n');
    const res = await post('/api/studio/preview', { text: raw });
    expect(res.status).toBe(200);
    expect(res.body.passages.length).toBeGreaterThan(0);
    expect(res.body.passages[0].text.startsWith('"Passage 1')).toBe(true);
    expect(res.body.passages[0].difficulty).toBeGreaterThanOrEqual(1);
    expect(JSON.stringify(res.body)).not.toContain('Licence');
    expect((await post('/api/studio/preview', { text: '' })).status).toBe(400);
  });

  it('publishes passages that are playable at once', async () => {
    const res = await publish([TEXT(3), TEXT(4)]);
    expect([res.status, res.body]).toEqual([201, { created: 2 }]);
    const mine = (await get('/api/studio/mine')).body.passages;
    expect(mine).toHaveLength(2);
    expect(mine[0].id).toMatch(/^s-[0-9a-f-]{36}$/);
    expect(deps.passages.getById(mine[0].id)).toBeDefined();
    expect(deps.passages.prose().map((p) => p.id)).toContain(mine[0].id);
    const row = await prisma.passage.findUniqueOrThrow({ where: { id: mine[0].id } });
    expect(row).toMatchObject({ source: 'studio', createdById: admin.user.id, kind: 'prose' });
    expect(row.difficulty).toBeGreaterThan(0);
    // seeding at the next start leaves them alone
    await seedPassages(prisma);
    expect(await prisma.passage.count({ where: { source: 'studio' } })).toBe(2);
  });

  it('refuses the whole import if one passage is invalid', async () => {
    const before = await prisma.passage.count();
    const res = await publish([TEXT(5), 'too short']);
    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe('Passage 2: text length must be 20–450');
    expect((await publish([])).status).toBe(400);
    const badYear = { title: 'T', author: 'A', year: 2101, passages: [{ text: TEXT(5) }] };
    expect((await post('/api/studio/publish', badYear)).status).toBe(400);
    expect(await prisma.passage.count()).toBe(before);
  });

  it('lets accounts see and delete only their own; used passages are switched off', async () => {
    await open('accounts');
    await publish([TEXT(6)], writer.cookie);
    const own = (await get('/api/studio/mine', writer.cookie)).body.passages;
    expect(own).toHaveLength(1);
    const adminSees = (await get('/api/studio/mine')).body.passages;
    expect(adminSees.length).toBeGreaterThanOrEqual(3);

    const other = adminSees.find((p: { id: string }) => p.id !== own[0].id);
    const denied = await post(`/api/studio/passages/${other.id}/delete`, {}, writer.cookie);
    expect(denied.status).toBe(404);
    const builtin = await post('/api/studio/passages/thoreau-walden-1/delete', {});
    expect(builtin.status).toBe(404);

    await prisma.race.create({
      data: {
        id: 'studio-race',
        mode: 'PRACTICE',
        passageId: own[0].id,
        racerCount: 1,
        startedAt: new Date(),
        endedAt: new Date(),
      },
    });
    const used = await post(`/api/studio/passages/${own[0].id}/delete`, {}, writer.cookie);
    expect(used.body).toEqual({ removed: false });
    expect(deps.passages.getById(own[0].id)).toBeUndefined();
    expect(await prisma.passage.findUnique({ where: { id: own[0].id } })).not.toBeNull();

    const unused = await post(`/api/studio/passages/${other.id}/delete`, {});
    expect(unused.body).toEqual({ removed: true });
    expect(await prisma.passage.findUnique({ where: { id: other.id } })).toBeNull();
  });

  it('never removes the last playable passage', async () => {
    await publish([TEXT(7)]);
    const last = await prisma.passage.findFirstOrThrow({ where: { text: TEXT(7) } });
    await prisma.passage.updateMany({ where: { id: { not: last.id } }, data: { disabled: true } });
    const res = await post(`/api/studio/passages/${last.id}/delete`, {});
    expect([res.status, res.body.error.code]).toEqual([409, 'BAD_STATE']);
    await prisma.passage.updateMany({ data: { disabled: false } });
  });

  it('accepts large bodies on studio routes only', async () => {
    const big = { text: 'word '.repeat(200_000) }; // about 1 MB
    expect((await post('/api/studio/preview', big)).status).toBe(200);
    const elsewhere = await post('/api/practice/results', big);
    expect(elsewhere.status).toBe(413);
    expect(elsewhere.body.error).toEqual({ code: 'VALIDATION', message: 'That is too large.' });
    const huge = await post('/api/studio/preview', { text: 'a'.repeat(7 * 1024 * 1024) });
    expect(huge.status).toBe(413);
  });
});

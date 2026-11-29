import { beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';
import { THEME_TOKENS, THEMES_PER_USER, type ThemeSpec } from '@sushi/shared';
import { createApp } from '../../app';
import { prisma } from '../../db';
import { signedIn, signedInAdmin } from '../../../test/admin';
import { makeDeps } from '../../../test/helpers';

/** black on white (and white on black for buttons): readable */
const colors = {
  ...(Object.fromEntries(THEME_TOKENS.map((t) => [t, '#000000'])) as ThemeSpec['colors']),
  bg: '#ffffff',
  surface: '#ffffff',
  primary: '#ffffff',
};
const spec = (over: Record<string, unknown> = {}) => ({
  id: 'custom-1',
  name: 'Plain',
  scheme: 'light',
  belt: 'slats',
  scenery: 'none',
  particles: 'none',
  colors,
  ...over,
});

describe('themes API', () => {
  let app: Express;
  beforeAll(async () => {
    app = createApp(await makeDeps());
  });

  const as = (cookie = '') => ({
    list: async () => (await request(app).get('/api/themes').set('Cookie', cookie)).body,
    save: (body: object) => request(app).post('/api/themes').set('Cookie', cookie).send(body),
    remove: (id: string) =>
      request(app).post(`/api/themes/${id}/delete`).set('Cookie', cookie).send({}),
  });
  const account = async () => {
    const { user, cookie } = await signedIn('look');
    return { user, ...as(cookie) };
  };
  const ids = (list: Array<{ id: string }>) => list.map((t) => t.id);

  it('needs an account to save or delete', async () => {
    const guest = as();
    expect((await guest.save({ spec: spec(), shared: false })).status).toBe(401);
    expect((await guest.remove('x')).status).toBe(401);
    expect((await guest.list()).mine).toEqual([]);
  });

  it('stores a theme under its own id and shows it only to its owner until shared', async () => {
    const a = await account();
    const saved = await a.save({ spec: spec({ id: 'neon-tokyo' }), shared: false });
    expect(saved.status).toBe(200);
    const { theme } = saved.body;
    expect(theme).toMatchObject({ owner: a.user.username, shared: false });
    expect(theme.id).not.toBe('neon-tokyo');
    expect(theme.spec.id).toBe(theme.id);
    expect(ids((await a.list()).mine)).toEqual([theme.id]);
    expect(ids((await as().list()).shared)).not.toContain(theme.id);

    const shared = await a.save({ id: theme.id, spec: spec({ name: 'Renamed' }), shared: true });
    expect(shared.body.theme).toMatchObject({ id: theme.id, shared: true });
    const seen = (await as().list()).shared.find((t: { id: string }) => t.id === theme.id);
    expect(seen.spec.name).toBe('Renamed');
    expect((await a.list()).mine).toHaveLength(1);
  });

  it.each([
    ['css in a colour', { colors: { ...colors, bg: 'url(http://example.test/x)' } }],
    ['an extra field', { css: '*{}' }],
    ['markup in the name', { name: '<script>' }],
    ['an unknown belt', { belt: '"><svg onload=x>' }],
  ])('rejects %s', async (_, over) => {
    const a = await account();
    const res = await a.save({ spec: spec(over), shared: false });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION');
    expect((await a.list()).mine).toEqual([]);
  });

  it('rejects a body without a theme', async () => {
    const a = await account();
    expect((await a.save({ shared: false })).status).toBe(400);
    expect((await a.save({ spec: spec(), shared: 'yes' })).status).toBe(400);
  });

  it('refuses to share unreadable colours, but keeps them for yourself', async () => {
    const a = await account();
    const faint = spec({ colors: { ...colors, text: '#fefefe' } });
    const res = await a.save({ spec: faint, shared: true });
    expect(res.status).toBe(400);
    expect(res.body.error.message).toContain('text on bg');
    expect((await a.save({ spec: faint, shared: false })).status).toBe(200);
  });

  it('lets only the owner change a theme', async () => {
    const owner = await account();
    const other = await account();
    const { id } = (await owner.save({ spec: spec(), shared: true })).body.theme;
    const res = await other.save({ id, spec: spec({ name: 'Taken' }), shared: true });
    expect(res.status).toBe(404);
    expect((await owner.list()).mine[0].spec.name).toBe('Plain');
    expect((await other.remove(id)).status).toBe(404);
    expect((await owner.remove(id)).status).toBe(200);
    expect((await owner.list()).mine).toEqual([]);
  });

  it('lets an admin delete a theme, and writes that down', async () => {
    const owner = await account();
    const admin = as((await signedInAdmin()).cookie);
    const { id } = (await owner.save({ spec: spec({ name: 'Loud' }), shared: true })).body.theme;
    expect((await admin.remove(id)).status).toBe(200);
    expect((await owner.list()).mine).toEqual([]);
    const entry = await prisma.auditLog.findFirst({
      where: { action: 'theme.delete', target: `Loud (${owner.user.username})` },
    });
    expect(entry).not.toBeNull();
  });

  it(`keeps at most ${THEMES_PER_USER} themes per account`, async () => {
    const a = await account();
    await prisma.theme.createMany({
      data: Array.from({ length: THEMES_PER_USER }, () => ({
        ownerId: a.user.id,
        name: 'Plain',
        spec: JSON.stringify(spec()),
      })),
    });
    const res = await a.save({ spec: spec(), shared: false });
    expect(res.status).toBe(400);
    expect(res.body.error.message).toContain(String(THEMES_PER_USER));
    const [first] = (await a.list()).mine;
    expect((await a.save({ id: first.id, spec: spec(), shared: false })).status).toBe(200);
  });

  it('leaves out stored themes that no longer pass the checks', async () => {
    const a = await account();
    await prisma.theme.createMany({
      data: [
        { ownerId: a.user.id, name: 'a', spec: 'not json', shared: true },
        { ownerId: a.user.id, name: 'b', spec: '{"id":"x"}', shared: true },
      ],
    });
    expect((await a.list()).mine).toEqual([]);
    expect((await request(app).get('/api/themes')).status).toBe(200);
  });
});

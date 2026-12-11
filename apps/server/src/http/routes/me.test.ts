import { beforeAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import type { Express } from 'express';
import { createApp } from '../../app';
import { prisma } from '../../db';
import { cookieHeader, makeDeps } from '../../../test/helpers';

describe('/api/me', () => {
  let app: Express;
  beforeAll(async () => {
    app = createApp(await makeDeps());
  });

  it('creates a guest on first visit and keeps it via cookie', async () => {
    const first = await request(app).get('/api/me');
    expect(first.status).toBe(200);
    expect(first.body.identity.kind).toBe('guest');
    expect(first.body.identity.displayName).toMatch(/^Guest [A-Za-z]+ \d{3}$/);
    const cookie = cookieHeader(first.headers['set-cookie']);
    expect(cookie).toMatch(/^sr_guest=/);

    const second = await request(app).get('/api/me').set('Cookie', cookie);
    expect(second.body.identity.id).toBe(first.body.identity.id);
    expect(second.headers['set-cookie']).toBeUndefined();
  });

  it('does not accept a guest id, which other players see, as the guest cookie', async () => {
    const first = await request(app).get('/api/me');
    const guest = first.body.identity;
    expect(cookieHeader(first.headers['set-cookie'])).not.toContain(guest.id);
    const stolen = await request(app).get('/api/me').set('Cookie', `sr_guest=${guest.id}`);
    expect(stolen.body.identity.id).not.toBe(guest.id);
  });

  it('swaps an old-style guest cookie (the bare id) for a token once', async () => {
    const id = randomUUID();
    await prisma.guest.create({ data: { id, displayName: 'Guest Old 123' } });
    const first = await request(app).get('/api/me').set('Cookie', `sr_guest=${id}`);
    expect(first.body.identity.id).toBe(id);
    const cookie = cookieHeader(first.headers['set-cookie']);
    expect(cookie).toMatch(/^sr_guest=/);
    expect(cookie).not.toContain(id);
    const again = await request(app).get('/api/me').set('Cookie', cookie);
    expect(again.body.identity.id).toBe(id);
    // the bare id no longer works
    const old = await request(app).get('/api/me').set('Cookie', `sr_guest=${id}`);
    expect(old.body.identity.id).not.toBe(id);
  });

  it('PATCH /api/me persists the sushi', async () => {
    const first = await request(app).get('/api/me');
    const cookie = cookieHeader(first.headers['set-cookie']);
    const patched = await request(app)
      .patch('/api/me')
      .set('Cookie', cookie)
      .send({ sushi: 'tamago' });
    expect(patched.status).toBe(200);
    expect(patched.body.identity.sushi).toBe('tamago');
    const again = await request(app).get('/api/me').set('Cookie', cookie);
    expect(again.body.identity.sushi).toBe('tamago');
  });

  it('rejects an invalid sushi', async () => {
    const res = await request(app).patch('/api/me').send({ sushi: 'pizza' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION');
    expect(res.body.error.fields.sushi).toBeTruthy();
  });
});

import { beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';
import { createApp } from '../../app';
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

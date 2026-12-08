import { beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';
import { createApp } from '../../app';
import { prisma } from '../../db';
import { makeDeps } from '../../../test/helpers';

const PASSWORD = 'old-password-1';
let n = 0;
const name = () => `pw_${process.pid}_${n++}`.slice(0, 20);

describe('changing your own password', () => {
  let app: Express;
  beforeAll(async () => {
    app = createApp(await makeDeps());
  });

  /** an account signed in on two devices */
  async function twoDevices() {
    const username = name();
    const here = request.agent(app);
    await here.post('/api/auth/signup').send({ username, password: PASSWORD });
    const there = request.agent(app);
    await there.post('/api/auth/login').send({ username, password: PASSWORD });
    return { username, here, there };
  }

  it('changes it, keeps this device and signs out the others', async () => {
    const { username, here, there } = await twoDevices();
    const res = await here
      .post('/api/me/password')
      .send({ current: PASSWORD, next: 'new-password-2' });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ signedOut: 1 });
    expect((await here.get('/api/me')).body.identity.kind).toBe('user');
    expect((await there.get('/api/me')).body.identity.kind).toBe('guest');
    const login = await request(app)
      .post('/api/auth/login')
      .send({ username, password: 'new-password-2' });
    expect(login.status).toBe(200);
  });

  it('refuses a wrong current password, with the field named', async () => {
    const { here } = await twoDevices();
    const res = await here
      .post('/api/me/password')
      .send({ current: 'nope', next: 'new-password-2' });
    expect(res.status).toBe(401);
    expect(res.body.error.fields).toEqual({ current: 'Your current password is wrong' });
  });

  it('checks the new password like sign-up does', async () => {
    const { here } = await twoDevices();
    const res = await here.post('/api/me/password').send({ current: PASSWORD, next: 'x' });
    expect(res.status).toBe(400);
    expect(res.body.error.fields.next).toMatch(/at least/);
  });

  it('is for accounts only', async () => {
    const res = await request(app)
      .post('/api/me/password')
      .send({ current: PASSWORD, next: 'new-password-2' });
    expect(res.status).toBe(401);
  });

  it('signs out the other devices on request', async () => {
    const { here, there } = await twoDevices();
    const res = await here.post('/api/me/signout-others').send({});
    expect(res.body).toEqual({ signedOut: 1 });
    expect((await there.get('/api/me')).body.identity.kind).toBe('guest');
    expect((await here.get('/api/me')).body.identity.kind).toBe('user');
    expect(
      await prisma.session.count({ where: { user: { username: { startsWith: 'pw_' } } } }),
    ).toBeGreaterThan(0);
  });
});

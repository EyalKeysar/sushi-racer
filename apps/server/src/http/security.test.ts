import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { io as ioClient } from 'socket.io-client';
import type { Express } from 'express';
import { createApp } from '../app';
import { prisma } from '../db';
import { hashPassword } from '../auth/password';
import { ADMIN_IDLE_MS, CONFIRM_WINDOW_MS, createSession, getSessionUser } from '../auth/sessions';
import { signedIn, signedInAdmin } from '../../test/admin';
import { createUser } from '../../test/fixtures';
import { createTestServer, makeDeps, type TestServer } from '../../test/helpers';
import { createIpAllowList } from './ipAllowList';
import { originAllowed } from './origin';

describe('origin check', () => {
  it('allows no Origin, the same host and listed origins; refuses the rest', () => {
    expect(originAllowed(undefined, 'host:3000', [])).toBe(true);
    expect(originAllowed('http://host:3000', 'host:3000', [])).toBe(true);
    expect(originAllowed('http://HOST:3000', 'host:3000', [])).toBe(true);
    expect(originAllowed('http://host:4000', 'host:3000', [])).toBe(false);
    expect(originAllowed('http://evil.lan', 'host:3000', [])).toBe(false);
    expect(originAllowed('null', 'host:3000', [])).toBe(false);
    expect(originAllowed('http://kiosk:8080', 'host:3000', ['http://kiosk:8080'])).toBe(true);
  });

  it('refuses a change sent from another site, but not reads', async () => {
    const app = createApp(await makeDeps());
    const post = await request(app)
      .post('/api/auth/logout')
      .set('Origin', 'http://other-app.lan:8080')
      .send({});
    expect(post.status).toBe(403);
    const same = await request(app)
      .post('/api/auth/logout')
      .set('Host', 'sushi.lan:3000')
      .set('Origin', 'http://sushi.lan:3000')
      .send({});
    expect(same.status).toBe(204);
    const get = await request(app).get('/api/me').set('Origin', 'http://other-app.lan:8080');
    expect(get.status).toBe(200);
  });

  describe('sockets', () => {
    let server: TestServer;
    beforeAll(async () => {
      server = await createTestServer();
    });
    afterAll(() => server.close());

    const connect = async (origin: string) => {
      const { cookie } = await server.newGuest();
      return new Promise<boolean>((resolve) => {
        const s = ioClient(server.url, {
          path: '/socket.io',
          transports: ['websocket'],
          extraHeaders: { cookie, origin },
          reconnection: false,
          forceNew: true,
        });
        s.once('connect', () => {
          s.close();
          resolve(true);
        });
        s.once('connect_error', () => {
          s.close();
          resolve(false);
        });
      });
    };

    it('connect from the server’s own pages only', async () => {
      expect(await connect(server.url)).toBe(true);
      expect(await connect('http://other-app.lan:8080')).toBe(false);
    });
  });
});

describe('admin address allow-list', () => {
  it('matches addresses and subnets, IPv4 seen through IPv6 too', () => {
    const allowed = createIpAllowList(['127.0.0.1', '::1', '192.168.10.0/24']);
    expect(allowed('127.0.0.1')).toBe(true);
    expect(allowed('::1')).toBe(true);
    expect(allowed('::ffff:192.168.10.77')).toBe(true);
    expect(allowed('192.168.11.1')).toBe(false);
    expect(allowed(undefined)).toBe(false);
    expect(createIpAllowList([])('10.1.2.3')).toBe(true);
    expect(() => createIpAllowList(['not-an-ip'])).toThrow(/ADMIN_ALLOWED_IPS/);
  });

  it('hides the admin pages from other addresses', async () => {
    const admin = await signedInAdmin();
    const open = createApp(await makeDeps({ ADMIN_ALLOWED_IPS: '' }));
    const closed = createApp(await makeDeps({ ADMIN_ALLOWED_IPS: '10.99.99.99' }));
    expect(
      (await request(open).get('/api/admin/settings').set('Cookie', admin.cookie)).status,
    ).toBe(200);
    expect(
      (await request(closed).get('/api/admin/settings').set('Cookie', admin.cookie)).status,
    ).toBe(404);
  });
});

describe('admin changes need the password typed recently', () => {
  let app: Express;
  beforeAll(async () => {
    app = createApp(await makeDeps());
  });

  async function staleAdmin(password: string) {
    const admin = await signedInAdmin();
    await prisma.user.update({
      where: { id: admin.user.id },
      data: { passwordHash: await hashPassword(password) },
    });
    await prisma.session.updateMany({
      where: { userId: admin.user.id },
      data: { confirmedAt: new Date(Date.now() - CONFIRM_WINDOW_MS - 1000) },
    });
    return admin;
  }

  it('asks again after the window, accepts the right password, then lets the change through', async () => {
    const admin = await staleAdmin('admin-pass-77');
    // signing out an account that does not exist: a change that writes no audit row, which
    // other test files count
    const change = () =>
      request(app).post('/api/admin/users/nobody/signout').set('Cookie', admin.cookie).send({});
    expect((await change()).body.error.code).toBe('CONFIRM_PASSWORD');
    // reading still works
    expect((await request(app).get('/api/admin/settings').set('Cookie', admin.cookie)).status).toBe(
      200,
    );
    const wrong = await request(app)
      .post('/api/auth/confirm')
      .set('Cookie', admin.cookie)
      .send({ password: 'nope-nope-nope' });
    expect(wrong.status).toBe(401);
    const right = await request(app)
      .post('/api/auth/confirm')
      .set('Cookie', admin.cookie)
      .send({ password: 'admin-pass-77' });
    expect(right.status).toBe(204);
    expect((await change()).body.error.message).toBe('No such player');
  });

  it('is not needed right after signing in', async () => {
    const admin = await signedInAdmin();
    const res = await request(app)
      .post('/api/admin/users/nobody/signout')
      .set('Cookie', admin.cookie)
      .send({});
    expect(res.body.error.message).toBe('No such player');
  });

  it('confirm needs an account', async () => {
    const res = await request(app).post('/api/auth/confirm').send({ password: 'whatever-1' });
    expect(res.status).toBe(401);
  });
});

describe('sessions', () => {
  it('end an admin session left idle, but not a player’s', async () => {
    const admin = await signedInAdmin();
    const player = await signedIn('idle');
    const later = Date.now() + ADMIN_IDLE_MS + 60_000;
    const token = (cookie: string) => cookie.replace('sr_session=', '');
    expect(await getSessionUser(prisma, token(admin.cookie), later)).toBeNull();
    expect(await getSessionUser(prisma, token(player.cookie), later)).not.toBeNull();
  });
});

describe('sign-in', () => {
  let app: Express;
  beforeAll(async () => {
    app = createApp(await makeDeps());
  });

  it('upgrades a password hash made with older settings', async () => {
    const user = await createUser('rehash');
    const { scryptSync, randomBytes } = await import('node:crypto');
    const salt = randomBytes(16);
    const hash = scryptSync('old-hash-pass', salt, 64, { N: 16384, r: 8, p: 1 });
    await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash: [
          'scrypt',
          16384,
          8,
          1,
          salt.toString('base64'),
          hash.toString('base64'),
        ].join('$'),
      },
    });
    const res = await request(app)
      .post('/api/auth/login')
      .send({ username: user.username, password: 'old-hash-pass' });
    expect(res.status).toBe(200);
    const after = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(after.passwordHash).toMatch(/^scrypt\$32768\$/);
  });

  it('limits attempts on one account from many addresses', async () => {
    // behind a trusted proxy each request below comes from its own address
    const proxied = createApp(await makeDeps({ TRUST_PROXY: 'true' }));
    const user = await createUser('target');
    let last = 0;
    const statuses: number[] = [];
    for (let i = 0; i < 31; i++) {
      const res = await request(proxied)
        .post('/api/auth/login')
        .set('X-Forwarded-For', `10.0.${i}.1`)
        .send({ username: user.username, password: `wrong-${i}` });
      last = res.status;
      statuses.push(res.status);
    }
    expect(last).toBe(429);
    expect(statuses.slice(0, 30).every((st) => st === 401)).toBe(true);
  });

  it('refuses common passwords and the username as password at sign-up', async () => {
    const common = await request(app)
      .post('/api/auth/signup')
      .send({ username: 'commonpw_user', password: 'Password123' });
    expect(common.body.error.fields.password).toMatch(/too common/);
    const same = await request(app)
      .post('/api/auth/signup')
      .send({ username: 'samepw_user1', password: 'SAMEPW_USER1' });
    expect(same.body.error.fields.password).toMatch(/cannot be your username/);
  });

  it('new sessions count as confirmed', async () => {
    const user = await createUser('fresh');
    const token = await createSession(prisma, user.id);
    const row = await prisma.session.findFirstOrThrow({ where: { userId: user.id } });
    expect(Date.now() - row.confirmedAt.getTime()).toBeLessThan(5000);
    expect(token).toBeTruthy();
  });
});

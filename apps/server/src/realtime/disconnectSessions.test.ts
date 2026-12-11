import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { io as ioClient } from 'socket.io-client';
import { prisma } from '../db';
import { hashPassword } from '../auth/password';
import { createSession } from '../auth/sessions';
import { signedIn } from '../../test/admin';
import {
  connectClient,
  createTestServer,
  type TestClient,
  type TestServer,
} from '../../test/helpers';

const PASSWORD = 'Old-maki-roll-77';

/** resolves with the reason once the socket is disconnected, or 'still connected' */
function disconnected(s: TestClient, waitMs = 400): Promise<string> {
  if (!s.connected) return Promise.resolve('already');
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve('still connected'), waitMs);
    s.once('disconnect', (reason) => {
      clearTimeout(timer);
      resolve(reason);
    });
  });
}

describe('S01 – ending sessions ends their sockets', () => {
  let server: TestServer;
  const open: TestClient[] = [];
  const connect = async (cookie: string) => {
    const s = await connectClient(server.url, cookie);
    open.push(s);
    return s;
  };

  beforeAll(async () => {
    server = await createTestServer();
  });
  afterAll(async () => {
    for (const s of open) s.close();
    await server.close();
  });

  /** an account with a real password and two signed-in devices */
  async function twoDevices() {
    const a = await signedIn('s01');
    await prisma.user.update({
      where: { id: a.user.id },
      data: { passwordHash: await hashPassword(PASSWORD) },
    });
    const b = `sr_session=${await createSession(prisma, a.user.id)}`;
    return { userId: a.user.id, cookieA: a.cookie, cookieB: b };
  }

  it('a password change keeps this device and drops the others; guests stay', async () => {
    const { cookieA, cookieB } = await twoDevices();
    const guest = await server.newGuest();
    const [sa, sb, sg] = await Promise.all([
      connect(cookieA),
      connect(cookieB),
      connect(guest.cookie),
    ]);
    const [a, b, g] = [disconnected(sa), disconnected(sb), disconnected(sg)];
    const res = await request(server.app)
      .post('/api/me/password')
      .set('Cookie', cookieA)
      .send({ current: PASSWORD, next: 'Brand-new-nigiri-42' });
    expect(res.status).toBe(200);
    expect(res.body.signedOut).toBe(1);
    expect(await b).toBe('io server disconnect');
    expect(await a).toBe('still connected');
    expect(await g).toBe('still connected');
  });

  it('"sign out other devices" drops the other devices only', async () => {
    const { cookieA, cookieB } = await twoDevices();
    const [sa, sb] = await Promise.all([connect(cookieA), connect(cookieB)]);
    const [a, b] = [disconnected(sa), disconnected(sb)];
    const res = await request(server.app)
      .post('/api/me/signout-others')
      .set('Cookie', cookieA)
      .send({});
    expect(res.status).toBe(200);
    expect(await b).toBe('io server disconnect');
    expect(await a).toBe('still connected');
  });

  it('logout drops only the sockets of that session', async () => {
    const { cookieA, cookieB } = await twoDevices();
    const [sa, sb] = await Promise.all([connect(cookieA), connect(cookieB)]);
    const [a, b] = [disconnected(sa), disconnected(sb)];
    const res = await request(server.app).post('/api/auth/logout').set('Cookie', cookieA).send({});
    expect(res.status).toBe(204);
    expect(await a).toBe('io server disconnect');
    expect(await b).toBe('still connected');
  });

  it('a socket recovered after a drop is dropped if its session ended meanwhile', async () => {
    const { userId, cookieA } = await twoDevices();
    const s: TestClient = ioClient(server.url, {
      path: '/socket.io',
      transports: ['websocket'],
      extraHeaders: { cookie: cookieA },
      reconnectionDelay: 50,
      forceNew: true,
    });
    open.push(s);
    await new Promise<void>((resolve) => s.once('connect', () => resolve()));
    // recovery needs an offset: one broadcast reaches the client first
    const got = new Promise<void>((resolve) => s.once('server:notice', () => resolve()));
    server.io.emit('server:notice', null);
    await got;

    // the transport drops, and the session ends while the socket is away
    s.io.engine.close();
    await prisma.session.deleteMany({ where: { userId } });
    const recovered = await new Promise<boolean>((resolve) =>
      s.once('connect', () => resolve(s.recovered)),
    );
    expect(recovered).toBe(true);
    expect(await disconnected(s, 1000)).toBe('io server disconnect');
  });
});

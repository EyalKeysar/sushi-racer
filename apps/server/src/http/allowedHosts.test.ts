import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { io as ioClient } from 'socket.io-client';
import { createApp } from '../app';
import { createTestServer, makeDeps, type TestServer } from '../../test/helpers';
import { createHostAllowList } from './origin';

describe('S02 – host allow list', () => {
  it('an empty list allows every host, even none', () => {
    const allowed = createHostAllowList([]);
    expect(allowed('anything.example:9999')).toBe(true);
    expect(allowed(undefined)).toBe(true);
  });

  it('matches names in any case; a name without a port allows any port', () => {
    const allowed = createHostAllowList(['Sushi.LAN', '192.168.1.20:3000', '[::1]:3000']);
    expect(allowed('sushi.lan:3000')).toBe(true);
    expect(allowed('SUSHI.lan')).toBe(true);
    expect(allowed('192.168.1.20:3000')).toBe(true);
    expect(allowed('192.168.1.20:4000')).toBe(false);
    expect(allowed('[::1]:3000')).toBe(true);
    expect(allowed('evil.example')).toBe(false);
    expect(allowed('sushi.lan.evil.example')).toBe(false);
    expect(allowed(undefined)).toBe(false);
    expect(allowed('sushi.lan/path')).toBe(false);
  });

  it('refuses an entry that is not a host when the server starts', () => {
    expect(() => createHostAllowList(['http://sushi.lan'])).toThrow(/ALLOWED_HOSTS/);
    expect(() => createHostAllowList(['sushi lan'])).toThrow(/ALLOWED_HOSTS/);
  });

  it('answers 421 for an unlisted host and lets listed ones through', async () => {
    const app = createApp(await makeDeps({ ALLOWED_HOSTS: 'sushi.lan' }));
    const bad = await request(app).get('/api/me').set('Host', 'rebound.evil.example');
    expect(bad.status).toBe(421);
    expect(bad.body.error.code).toBe('FORBIDDEN');
    const good = await request(app).get('/api/me').set('Host', 'sushi.lan:3000');
    expect(good.status).toBe(200);
  });

  it('behind a trusted proxy checks the forwarded host', async () => {
    const app = createApp(await makeDeps({ ALLOWED_HOSTS: 'sushi.lan', TRUST_PROXY: 'true' }));
    const bad = await request(app)
      .get('/api/me')
      .set('Host', 'sushi.lan')
      .set('X-Forwarded-Host', 'rebound.evil.example');
    expect(bad.status).toBe(421);
    const good = await request(app)
      .get('/api/me')
      .set('Host', 'internal:3000')
      .set('X-Forwarded-Host', 'sushi.lan');
    expect(good.status).toBe(200);
  });

  describe('sockets', () => {
    let server: TestServer;
    beforeAll(async () => {
      // the test client reaches the server as 127.0.0.1
      server = await createTestServer({ ALLOWED_HOSTS: '127.0.0.1' });
    });
    afterAll(() => server.close());

    const connects = async (host?: string) => {
      const { cookie } = await server.newGuest();
      return new Promise<boolean>((resolve) => {
        const s = ioClient(server.url, {
          path: '/socket.io',
          transports: ['websocket'],
          extraHeaders: host ? { cookie, host } : { cookie },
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

    it('refuses a socket for an unlisted host', async () => {
      expect(await connects()).toBe(true);
      expect(await connects('rebound.evil.example')).toBe(false);
    });
  });
});

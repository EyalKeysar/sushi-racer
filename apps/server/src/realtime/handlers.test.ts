import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { connectClient, createTestServer, emitAck, type TestServer } from '../../test/helpers';

describe('socket handshake', () => {
  let srv: TestServer;
  beforeAll(async () => {
    srv = await createTestServer();
  });
  afterAll(() => srv.close());

  it('rejects a connection without an identity cookie', async () => {
    await expect(connectClient(srv.url, '')).rejects.toThrow('NO_IDENTITY');
  });

  it('connects with a guest cookie and answers time:sync', async () => {
    const { cookie } = await srv.newGuest();
    const s = await connectClient(srv.url, cookie);
    const res = await emitAck<{ serverNow: number }>(s, 'time:sync', { clientNow: Date.now() });
    expect(res.ok).toBe(true);
    if (res.ok) expect(Math.abs(res.data.serverNow - Date.now())).toBeLessThan(1000);
    s.close();
  });

  it('acks VALIDATION for a bad payload', async () => {
    const { cookie } = await srv.newGuest();
    const s = await connectClient(srv.url, cookie);
    const res = await emitAck(s, 'time:sync', { clientNow: 'nope' });
    expect(res).toEqual({ ok: false, error: { code: 'VALIDATION', message: 'Invalid payload' } });
    s.close();
  });
});

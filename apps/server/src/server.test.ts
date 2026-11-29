import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from './app';
import { connectClient, createTestServer, emitAck, makeDeps } from '../test/helpers';

const IDLE = { racesRunning: 0, racersOnline: 0 };

describe('createServer', () => {
  it('reports no races when the app runs without realtime services', async () => {
    const res = await request(createApp(await makeDeps())).get('/api/stats/live');
    expect(res.body).toEqual(IDLE);
  });

  it('serves the API and reflects a running race in /api/stats/live', async () => {
    const ts = await createTestServer({ SR_COUNTDOWN_MS: '50', SR_LOBBY_FILL_MS: '50' });
    try {
      const stats = async () => (await request(ts.url).get('/api/stats/live')).body as typeof IDLE;
      expect(await stats()).toEqual(IDLE);

      const { cookie } = await ts.newGuest();
      const client = await connectClient(ts.url, cookie);
      const started = new Promise<void>((resolve) => {
        client.on('race:state', (s) => {
          if (s.status === 'RACING') resolve();
        });
      });
      await emitAck(client, 'queue:join', {});
      await started;

      expect(await stats()).toEqual({ racesRunning: 1, racersOnline: 1 });
      client.close();
    } finally {
      await ts.close();
    }
  });
});

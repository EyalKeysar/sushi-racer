import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../app';
import { createCreateLimits, TABLES_PER_MINUTE } from '../realtime/createLimits';
import { makeDeps } from '../../test/helpers';

describe('R13 limits', () => {
  it('limits new guests per address', async () => {
    const app = createApp(await makeDeps({ SR_NEW_GUESTS_PER_10_MIN: '3' }));
    for (let i = 0; i < 3; i++) expect((await request(app).get('/api/me')).status).toBe(200);
    const res = await request(app).get('/api/me');
    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe('RATE_LIMITED');
    // someone who already has a guest is not affected
    const agent = request.agent(createApp(await makeDeps({ SR_NEW_GUESTS_PER_10_MIN: '1' })));
    await agent.get('/api/me');
    expect((await agent.get('/api/me')).status).toBe(200);
  });

  it('limits logins per address across usernames', async () => {
    const agent = request.agent(createApp(await makeDeps()));
    await agent.get('/api/me');
    for (let i = 0; i < 50; i++) {
      const res = await agent
        .post('/api/auth/login')
        .send({ username: `nobody${i}`, password: 'x' });
      expect(res.status).toBe(401);
    }
    const res = await agent.post('/api/auth/login').send({ username: 'nobody99', password: 'x' });
    expect(res.status).toBe(429);
  }, 30_000);

  it('limits new rooms and raids per player', () => {
    const limits = createCreateLimits();
    for (let i = 0; i < TABLES_PER_MINUTE; i++) limits.table('g:a');
    expect(() => limits.table('g:a')).toThrow(/a lot of tables/);
    expect(() => limits.table('g:b')).not.toThrow();
  });

  it('lets the page connect only to this server', async () => {
    const res = await request(createApp(await makeDeps())).get('/api/health');
    expect(res.headers['content-security-policy']).toContain("connect-src 'self'");
    expect(res.headers['content-security-policy']).not.toContain('ws:');
  });
});

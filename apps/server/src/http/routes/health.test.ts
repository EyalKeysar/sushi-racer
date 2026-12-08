import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { healthRouter } from './health';

const appWith = (query: () => Promise<unknown>) =>
  express().use('/api', healthRouter({ $queryRawUnsafe: query } as never, 50));

describe('GET /api/health', () => {
  it('is ok when the database answers', async () => {
    const res = await request(appWith(() => Promise.resolve([]))).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ ok: true, db: true });
  });

  it('answers 503 when the database fails', async () => {
    const res = await request(appWith(() => Promise.reject(new Error('locked')))).get(
      '/api/health',
    );
    expect(res.status).toBe(503);
    expect(res.body).toMatchObject({ ok: false, db: false });
  });

  it('answers 503 when the database hangs', async () => {
    const res = await request(appWith(() => new Promise(() => {}))).get('/api/health');
    expect(res.status).toBe(503);
  });
});

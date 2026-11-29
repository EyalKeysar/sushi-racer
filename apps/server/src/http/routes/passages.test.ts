import { beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';
import { createApp } from '../../app';
import { makeDeps } from '../../../test/helpers';

describe('GET /api/passages/random', () => {
  let app: Express;
  beforeAll(async () => {
    app = createApp(await makeDeps());
  });

  it('returns a passage DTO', async () => {
    const res = await request(app).get('/api/passages/random');
    expect(res.status).toBe(200);
    expect(res.body.passage).toEqual({
      id: expect.any(String),
      text: expect.any(String),
      title: expect.any(String),
      author: expect.any(String),
      year: expect.any(Number),
      kind: 'prose',
      language: null,
    });
  });

  it('returns a specific passage by id', async () => {
    const res = await request(app).get('/api/passages/random?id=austen-pride-1');
    expect(res.body.passage.title).toBe('Pride and Prejudice');
  });

  it('404s for unknown or inactive ids', async () => {
    expect((await request(app).get('/api/passages/random?id=unknown')).status).toBe(404);
    const inactive = await request(app).get('/api/passages/random?id=test-short');
    expect(inactive.status).toBe(404);
    expect(inactive.body.error.code).toBe('NOT_FOUND');
  });

  it('honours exclude', async () => {
    const ids = new Set<string>();
    for (let i = 0; i < 30; i++) {
      const res = await request(app).get(
        '/api/passages/random?exclude=austen-pride-1,austen-sense-1',
      );
      ids.add(res.body.passage.id);
    }
    expect(ids.has('austen-pride-1')).toBe(false);
    expect(ids.has('austen-sense-1')).toBe(false);
  });

  it('picks by difficulty, falling back to any passage', async () => {
    const deps = await makeDeps();
    const levels = new Set(deps.passages.prose().map((p) => p.difficulty));
    expect(levels.has(0)).toBe(false); // the seed rates every passage
    const [level] = levels;
    const filtered = createApp(deps);
    for (let i = 0; i < 20; i++) {
      const res = await request(filtered).get(`/api/passages/random?difficulty=${level}`);
      expect(deps.passages.getById(res.body.passage.id)!.difficulty).toBe(level);
    }
    const missing = [1, 2, 3, 4, 5].find((n) => !levels.has(n));
    if (missing) {
      const any = await request(filtered).get(`/api/passages/random?difficulty=${missing}`);
      expect(any.status).toBe(200);
    }
    expect((await request(filtered).get('/api/passages/random?difficulty=6')).status).toBe(400);
  });

  it('uses SR_FIXED_PASSAGE_ID when set', async () => {
    const fixedApp = createApp(await makeDeps({ SR_FIXED_PASSAGE_ID: 'test-short' }));
    const res = await request(fixedApp).get('/api/passages/random');
    expect(res.body.passage.id).toBe('test-short');
  });
});

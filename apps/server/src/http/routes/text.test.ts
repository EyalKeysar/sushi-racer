import { beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';
import { TEXT_CHUNK_MIN_CHARS } from '@sushi/shared';
import { createApp } from '../../app';
import { makeDeps } from '../../../test/helpers';

describe('GET /api/text/chunk', () => {
  let app: Express;
  beforeAll(async () => {
    app = createApp(await makeDeps());
  });

  const get = (query: string) => request(app).get(`/api/text/chunk${query}`);

  it('returns the same long chunk for the same seed and index', async () => {
    const a = await get('?seed=4294967295&index=0');
    expect(a.status).toBe(200);
    expect(a.body.chunk.length).toBeGreaterThanOrEqual(TEXT_CHUNK_MIN_CHARS);
    expect(a.body.chunk.endsWith(' ')).toBe(true);
    expect((await get('?seed=4294967295&index=0')).body).toEqual(a.body);
    expect((await get('?seed=4294967295&index=1')).body.chunk).not.toBe(a.body.chunk);
  });

  it('rejects bad parameters', async () => {
    for (const q of [
      '',
      '?seed=1',
      '?seed=-1&index=0',
      '?seed=4294967296&index=0',
      '?seed=1&index=100001',
      '?seed=1.5&index=0',
      '?seed=a&index=0',
    ]) {
      const res = await get(q);
      expect(res.status, q).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION');
    }
  });
});

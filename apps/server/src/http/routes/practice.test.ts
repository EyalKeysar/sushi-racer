import { beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';
import { createApp } from '../../app';
import { prisma } from '../../db';
import { cookieHeader, makeDeps } from '../../../test/helpers';

describe('POST /api/practice/results', () => {
  let app: Express;
  beforeAll(async () => {
    app = createApp(await makeDeps());
  });

  it('stores a valid result', async () => {
    const me = await request(app).get('/api/me');
    const cookie = cookieHeader(me.headers['set-cookie']);
    const res = await request(app).post('/api/practice/results').set('Cookie', cookie).send({
      passageId: 'thoreau-walden-1',
      durationMs: 60000,
      totalKeystrokes: 220,
      correctKeystrokes: 209,
    });
    expect(res.status).toBe(201);
    // walden passage is 212 chars → 42.4 WPM in 60 s
    expect(res.body.result).toEqual({ place: null, wpm: 42.4, accuracy: 95, durationMs: 60000 });
    const rows = await prisma.raceResult.findMany({ where: { guestId: me.body.identity.id } });
    expect(rows).toHaveLength(1);
    expect(rows[0]?.mode).toBe('PRACTICE');
  });

  it('stores the rules, and does not rank a foggy run', async () => {
    const me = await request(app).get('/api/me');
    const cookie = cookieHeader(me.headers['set-cookie']);
    const body = {
      passageId: 'thoreau-walden-1',
      durationMs: 60000,
      totalKeystrokes: 212,
      correctKeystrokes: 212,
    };
    for (const rules of [undefined, 'SD', 'FOG:FOG']) {
      const res = await request(app)
        .post('/api/practice/results')
        .set('Cookie', cookie)
        .send({ ...body, rules });
      expect(res.status).toBe(201);
    }
    const rows = await prisma.raceResult.findMany({ where: { guestId: me.body.identity.id } });
    expect(rows.map((r) => `${r.rules}:${r.ranked}`).sort()).toEqual(
      [':true', 'FOG:FOG:false', 'SD:true'].sort(),
    );
  });

  it('rejects bad input', async () => {
    const base = {
      passageId: 'thoreau-walden-1',
      durationMs: 5000,
      totalKeystrokes: 5,
      correctKeystrokes: 5,
    };
    expect(
      (
        await request(app)
          .post('/api/practice/results')
          .send({ ...base, passageId: 'nope' })
      ).status,
    ).toBe(404);
    expect(
      (
        await request(app)
          .post('/api/practice/results')
          .send({ ...base, durationMs: 0 })
      ).status,
    ).toBe(400);
    expect(
      (
        await request(app)
          .post('/api/practice/results')
          .send({ ...base, correctKeystrokes: 6 })
      ).status,
    ).toBe(400);
  });
});

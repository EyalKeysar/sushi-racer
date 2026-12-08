import express from 'express';
import request from 'supertest';
import { Prisma } from '@prisma/client';
import { describe, expect, it } from 'vitest';
import { prisma } from '../db';
import { wrap } from '../realtime/wrap';
import { z } from 'zod';
import { errorHandler, knownDbError } from './errors';

const known = (code: string) =>
  new Prisma.PrismaClientKnownRequestError('x', { code, clientVersion: '6' });

describe('database errors', () => {
  it('maps "not found" and "already exists"', () => {
    expect(knownDbError(known('P2025'))).toMatchObject({ status: 404, code: 'NOT_FOUND' });
    expect(knownDbError(known('P2002'))).toMatchObject({ status: 409 });
    expect(knownDbError(known('P1001'))).toBeNull();
    expect(knownDbError(new Error('x'))).toBeNull();
  });

  it('a route deleting a missing row answers 404, not 500', async () => {
    const app = express();
    app.post('/gone', async () => {
      await prisma.user.delete({ where: { id: 'no-such-user' } });
    });
    app.use(errorHandler);
    const res = await request(app).post('/gone');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('a socket handler answers the same way', async () => {
    let answer: unknown;
    await wrap(z.object({}), () => {
      throw known('P2025');
    })({}, (r) => (answer = r));
    expect(answer).toEqual({
      ok: false,
      error: { code: 'NOT_FOUND', message: 'That no longer exists.' },
    });
  });
});

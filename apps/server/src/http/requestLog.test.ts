import express from 'express';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { log } from '../logger';
import { requestLog } from './requestLog';

afterEach(() => vi.restoreAllMocks());

describe('requestLog', () => {
  it('logs a failed request as a warning with its duration, without the query', async () => {
    const warn = vi.spyOn(log, 'warn').mockImplementation(() => {});
    const app = express()
      .use(requestLog)
      .get('/api/x', (_req, res) => {
        res.status(500).end();
      });
    await request(app).get('/api/x?secret=1');
    expect(warn).toHaveBeenCalledWith(
      'Request failed',
      expect.objectContaining({
        method: 'GET',
        path: '/api/x',
        status: 500,
        ms: expect.any(Number),
      }),
    );
  });

  it('logs a normal request at debug', async () => {
    const debug = vi.spyOn(log, 'debug').mockImplementation(() => {});
    const app = express()
      .use(requestLog)
      .get('/api/y', (_req, res) => {
        res.json({});
      });
    await request(app).get('/api/y');
    expect(debug).toHaveBeenCalledWith('Request', expect.objectContaining({ status: 200 }));
  });
});

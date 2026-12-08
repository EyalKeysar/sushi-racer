import type { RequestHandler } from 'express';
import { log } from '../logger';

/** a request slower than this is logged at `info` */
export const SLOW_MS = 500;

/** R12 – one log line per API request when it ends: method, path, status and duration. */
export const requestLog: RequestHandler = (req, res, next) => {
  const start = performance.now();
  res.on('finish', () => {
    const ms = Math.round(performance.now() - start);
    const data = {
      method: req.method,
      path: req.originalUrl.split('?')[0],
      status: res.statusCode,
      ms,
    };
    if (res.statusCode >= 500) log.warn('Request failed', data);
    else if (ms > SLOW_MS) log.info('Slow request', data);
    else log.debug('Request', data);
  });
  next();
};

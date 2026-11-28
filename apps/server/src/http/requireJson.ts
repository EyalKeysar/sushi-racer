import type { RequestHandler } from 'express';
import { HttpError } from './errors';

/** POST/PATCH/PUT must be application/json (CSRF protection together with SameSite=Lax). */
export const requireJson: RequestHandler = (req, _res, next) => {
  if (['POST', 'PATCH', 'PUT'].includes(req.method) && !req.is('application/json')) {
    next(new HttpError(415, 'UNSUPPORTED_MEDIA', 'Content-Type must be application/json'));
    return;
  }
  next();
};

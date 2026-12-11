import type { ErrorRequestHandler } from 'express';
import { Prisma } from '@prisma/client';
import { ZodError } from 'zod';
import type { ApiErrorBody, ErrorCode } from '@sushi/shared';
import { log } from '../logger';
// keeps zod's own messages worded as before (zod 3); must load before any request is parsed
import './zodMessages';

export class HttpError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: ErrorCode,
    message: string,
    public readonly fields?: Record<string, string>,
  ) {
    super(message);
  }
}

export const notFound = (message = 'Not found') => new HttpError(404, 'NOT_FOUND', message);

export function zodToHttpError(err: ZodError): HttpError {
  const fields: Record<string, string> = {};
  for (const issue of err.issues) {
    const key = issue.path.join('.') || '_';
    if (!fields[key]) fields[key] = issue.message;
  }
  const first = Object.values(fields)[0] ?? 'Invalid request';
  return new HttpError(400, 'VALIDATION', first, fields);
}

/**
 * R07 – database errors a request can cause by racing another one (two admins deleting the same
 * row, two players taking the same name): answered plainly instead of as a 500.
 */
export function knownDbError(err: unknown): HttpError | null {
  if (!(err instanceof Prisma.PrismaClientKnownRequestError)) return null;
  if (err.code === 'P2025') return new HttpError(404, 'NOT_FOUND', 'That no longer exists.');
  if (err.code === 'P2002') {
    return new HttpError(409, 'BAD_STATE', 'That already exists. Try again.');
  }
  return null;
}

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  let e: HttpError;
  const db = knownDbError(err);
  if (err instanceof HttpError) e = err;
  else if (db) e = db;
  else if (err instanceof ZodError) e = zodToHttpError(err);
  else if (err && typeof err === 'object' && 'type' in err && err.type === 'entity.parse.failed') {
    e = new HttpError(400, 'VALIDATION', 'Request body is not valid JSON');
  } else if (err && typeof err === 'object' && 'type' in err && err.type === 'entity.too.large') {
    e = new HttpError(413, 'VALIDATION', 'That is too large.');
  } else {
    log.error('Unhandled error', { err: err instanceof Error ? err.stack : String(err) });
    e = new HttpError(500, 'INTERNAL', 'Something went wrong in the kitchen.');
  }
  const body: ApiErrorBody = { error: { code: e.code, message: e.message } };
  if (e.fields) body.error.fields = e.fields;
  res.status(e.status).json(body);
};

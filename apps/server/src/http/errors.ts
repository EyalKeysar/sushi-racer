import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';
import type { ApiErrorBody, ErrorCode } from '@sushi/shared';
import { log } from '../logger';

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

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  let e: HttpError;
  if (err instanceof HttpError) e = err;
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

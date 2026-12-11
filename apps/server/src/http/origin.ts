import type { IncomingHttpHeaders } from 'node:http';
import type { RequestHandler } from 'express';
import type { Config } from '../config';
import { HttpError } from './errors';
import { securityEvent } from './securityLog';

const first = (v: string | string[] | undefined) =>
  (Array.isArray(v) ? v[0] : v)?.split(',')[0]?.trim();

/** the host the browser asked for (behind a trusted proxy, the one it forwarded) */
export function requestHost(headers: IncomingHttpHeaders, trustProxy: boolean) {
  return (trustProxy && first(headers['x-forwarded-host'])) || first(headers.host);
}

/**
 * A browser request may come only from a page of this server (or an origin the operator
 * allowed). Requests without an Origin header are not from a browser page and are let through;
 * the cookies' SameSite=Lax already keeps other sites' forms out.
 */
export function originAllowed(
  origin: string | undefined,
  host: string | undefined,
  allowed: readonly string[],
): boolean {
  if (origin === undefined) return true;
  let url: URL;
  try {
    url = new URL(origin);
  } catch {
    return false; // includes the opaque origin "null"
  }
  if (allowed.includes(url.origin)) return true;
  return host !== undefined && url.host.toLowerCase() === host.toLowerCase();
}

/** checks the Origin of every request that changes something */
export function requireSameOrigin(config: Config): RequestHandler {
  return (req, _res, next) => {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
    const origin = req.get('origin');
    if (
      originAllowed(origin, requestHost(req.headers, config.TRUST_PROXY), config.ALLOWED_ORIGINS)
    ) {
      return next();
    }
    securityEvent('origin refused', { origin, path: req.originalUrl.split('?')[0], ip: req.ip });
    next(new HttpError(403, 'FORBIDDEN', 'This request came from another site.'));
  };
}

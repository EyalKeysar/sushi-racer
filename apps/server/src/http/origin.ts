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

/** `sushi.lan:3000` → hostname and port (port '' when absent); null if it is not a host */
function parseHost(value: string): { hostname: string; port: string } | null {
  if (!/^[A-Za-z0-9.:[\]-]+$/.test(value)) return null;
  try {
    const url = new URL(`http://${value}`);
    return { hostname: url.hostname.toLowerCase(), port: url.port };
  } catch {
    return null;
  }
}

/**
 * S02 – the host names (`host` or `host:port`) this server answers to. An empty list allows every
 * host. A request asking for another name was sent through a name that points here without the
 * operator's say (DNS rebinding). Throws on an entry that is not a host, so a typo is found at start.
 */
export function createHostAllowList(
  entries: readonly string[],
): (host: string | undefined) => boolean {
  if (entries.length === 0) return () => true;
  const allowed = entries.map((entry) => {
    const parsed = parseHost(entry);
    if (!parsed) throw new Error(`ALLOWED_HOSTS: "${entry}" is not a host name`);
    return parsed;
  });
  return (host) => {
    const asked = host === undefined ? null : parseHost(host);
    if (!asked) return false;
    return allowed.some(
      (a) => a.hostname === asked.hostname && (a.port === '' || a.port === asked.port),
    );
  };
}

/** refuses requests for a host name not in ALLOWED_HOSTS (421) */
export function requireAllowedHost(config: Config): RequestHandler {
  const hostAllowed = createHostAllowList(config.ALLOWED_HOSTS);
  return (req, _res, next) => {
    const host = requestHost(req.headers, config.TRUST_PROXY);
    if (hostAllowed(host)) return next();
    securityEvent('host refused', { host, ip: req.ip });
    next(new HttpError(421, 'FORBIDDEN', 'Unknown host name.'));
  };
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

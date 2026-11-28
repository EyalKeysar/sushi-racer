import type { CookieOptions, Response } from 'express';
import { GUEST_COOKIE, GUEST_TTL_MS, SESSION_COOKIE, SESSION_TTL_MS } from '@sushi/shared';
import type { Config } from '../config';

function base(config: Config): CookieOptions {
  return { httpOnly: true, sameSite: 'lax', secure: config.COOKIE_SECURE, path: '/' };
}

export function setGuestCookie(res: Response, config: Config, guestId: string) {
  res.cookie(GUEST_COOKIE, guestId, { ...base(config), maxAge: GUEST_TTL_MS });
}

export function clearGuestCookie(res: Response, config: Config) {
  res.clearCookie(GUEST_COOKIE, base(config));
}

export function setSessionCookie(res: Response, config: Config, token: string) {
  res.cookie(SESSION_COOKIE, token, { ...base(config), maxAge: SESSION_TTL_MS });
}

export function clearSessionCookie(res: Response, config: Config) {
  res.clearCookie(SESSION_COOKIE, base(config));
}

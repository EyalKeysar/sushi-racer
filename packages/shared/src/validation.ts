import {
  PASSWORD_MAX,
  PASSWORD_MIN,
  RESERVED_USERNAMES,
  ROOM_CODE_ALPHABET,
  ROOM_CODE_LENGTH,
  SUSHI_KINDS,
  USERNAME_RE,
} from './constants';
import type { SushiKind } from './types';

export function isValidUsername(s: string): boolean {
  if (!USERNAME_RE.test(s)) return false;
  const lower = s.toLowerCase();
  return !RESERVED_USERNAMES.includes(lower) && !lower.startsWith('guest');
}

export function isValidPassword(s: string): boolean {
  return s.length >= PASSWORD_MIN && s.length <= PASSWORD_MAX;
}

export function normalizeRoomCode(s: string): string {
  return s
    .toUpperCase()
    .split('')
    .filter((c) => ROOM_CODE_ALPHABET.includes(c))
    .join('')
    .slice(0, ROOM_CODE_LENGTH);
}

export function isValidRoomCode(s: string): boolean {
  return s.length === ROOM_CODE_LENGTH && normalizeRoomCode(s) === s;
}

export function isSushiKind(s: unknown): s is SushiKind {
  return typeof s === 'string' && (SUSHI_KINDS as readonly string[]).includes(s);
}

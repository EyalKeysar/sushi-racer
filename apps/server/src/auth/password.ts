import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from 'node:crypto';
import { HttpError } from '../http/errors';

/**
 * scrypt cost. 2^15 × 8 × 128 bytes = 32 MiB per hash: stronger than the old 2^14, while a
 * classroom signing in at once (30 × 32 MiB) still fits a small on-prem box.
 */
const N = 32768;
const R = 8;
const P = 1;
const KEY_LEN = 64;
const SALT_LEN = 16;
/** Node refuses scrypt above 32 MiB unless told otherwise; leave room for older/stronger hashes */
const MAX_MEM = 256 * 1024 * 1024;

/** S04 – hashes run at once (each takes 32 MiB); the rest wait their turn */
export const HASH_PARALLEL = 4;
/** S04 – past this many waiting, a new hash is refused at once */
export const HASH_QUEUE_MAX = 64;

let running = 0;
const waiting: (() => void)[] = [];

/** waits for a free slot; the caller must call `release` when done */
async function takeSlot(): Promise<void> {
  if (running < HASH_PARALLEL) {
    running++;
    return;
  }
  if (waiting.length >= HASH_QUEUE_MAX) {
    throw new HttpError(503, 'RATE_LIMITED', 'The server is busy. Try again in a moment.');
  }
  // the slot is handed over by `release`, so `running` stays the same
  await new Promise<void>((resolve) => waiting.push(resolve));
}

function release() {
  const next = waiting.shift();
  if (next) next();
  else running--;
}

async function derive(
  password: string,
  salt: Buffer,
  len: number,
  opts: ScryptOptions,
): Promise<Buffer> {
  await takeSlot();
  try {
    return await new Promise<Buffer>((resolve, reject) => {
      scrypt(password, salt, len, { ...opts, maxmem: MAX_MEM }, (err, key) =>
        err ? reject(err) : resolve(key),
      );
    });
  } finally {
    release();
  }
}

/** ARCH §14.2 – `scrypt$N$r$p$<saltBase64>$<hashBase64>` (Node core, no native modules). */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SALT_LEN);
  const hash = await derive(password, salt, KEY_LEN, { N, r: R, p: P });
  return ['scrypt', N, R, P, salt.toString('base64'), hash.toString('base64')].join('$');
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, n, r, p, salt, hash] = stored.split('$');
  if (scheme !== 'scrypt' || !n || !r || !p || !salt || !hash) return false;
  const expected = Buffer.from(hash, 'base64');
  if (expected.length === 0) return false;
  const actual = await derive(password, Buffer.from(salt, 'base64'), expected.length, {
    N: Number(n),
    r: Number(r),
    p: Number(p),
  });
  return timingSafeEqual(actual, expected);
}

/** true when a stored hash uses other (older) settings: re-hash it at the next sign-in */
export function needsRehash(stored: string): boolean {
  const [scheme, n, r, p] = stored.split('$');
  return scheme !== 'scrypt' || Number(n) !== N || Number(r) !== R || Number(p) !== P;
}

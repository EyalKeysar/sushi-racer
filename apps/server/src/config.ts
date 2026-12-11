import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { COUNTDOWN_MS, LOBBY_FILL_MS } from '@sushi/shared';

const bool = z
  .enum(['true', 'false', '1', '0', ''])
  .optional()
  .transform((v) => v === 'true' || v === '1');

const optionalInt = z
  .string()
  .optional()
  .transform((v) => (v === undefined || v === '' ? undefined : Number.parseInt(v, 10)))
  .pipe(z.number().int().nonnegative().optional());

/** a comma-separated list; empty entries are dropped */
const list = z
  .string()
  .optional()
  .transform((v) =>
    (v ?? '')
      .split(',')
      .map((x) => x.trim())
      .filter(Boolean),
  );

const schema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  HOST: z.string().default('0.0.0.0'),
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.string().default('file:./sushi.db'),
  COOKIE_SECURE: bool,
  TRUST_PROXY: bool,
  /** extra browser origins allowed to call the API and sockets (the server's own always is) */
  ALLOWED_ORIGINS: list,
  /** S02 – host names (optionally `:port`) the server answers to; empty = any (DNS rebinding) */
  ALLOWED_HOSTS: list,
  /** addresses or IPv4/IPv6 subnets that may use the admin pages; empty = any */
  ADMIN_ALLOWED_IPS: list,
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
  /** R12 – also write the log to daily files next to this path */
  LOG_FILE: z.string().optional(),
  /** R13 – new guests one address may create per 10 minutes (a school behind one address) */
  SR_NEW_GUESTS_PER_10_MIN: z.coerce.number().int().positive().default(120),
  LOG_KEEP_DAYS: z.coerce.number().int().positive().default(14),
  WEB_DIST_DIR: z.string().optional(),
  SR_BACKUP_DIR: z.string().optional(),
  /** R06 – hours between automatic backups; 0 turns them off */
  SR_BACKUP_EVERY_HOURS: z.coerce.number().nonnegative().default(24),
  /** R06 – automatic backups kept (manual ones are never deleted) */
  SR_BACKUP_KEEP: z.coerce.number().int().positive().default(7),
  SR_COUNTDOWN_MS: optionalInt,
  SR_LOBBY_FILL_MS: optionalInt,
  SR_FIXED_PASSAGE_ID: z
    .string()
    .optional()
    .transform((v) => (v ? v : undefined)),
});

export type Config = ReturnType<typeof loadConfig>;

export function loadConfig(env: NodeJS.ProcessEnv = process.env) {
  const parsed = schema.parse(env);
  return Object.freeze({
    ...parsed,
    WEB_DIST_DIR: parsed.WEB_DIST_DIR ?? fileURLToPath(new URL('../../web/dist', import.meta.url)),
    // this file and the bundled dist/index.js are both one level below apps/server
    BACKUP_DIR: parsed.SR_BACKUP_DIR || fileURLToPath(new URL('../backups', import.meta.url)),
    timings: Object.freeze({
      countdownMs: parsed.SR_COUNTDOWN_MS ?? COUNTDOWN_MS,
      lobbyFillMs: parsed.SR_LOBBY_FILL_MS ?? LOBBY_FILL_MS,
    }),
  });
}

/** Process-wide config, read once at import time. Tests may call loadConfig() directly. */
export const config = loadConfig();

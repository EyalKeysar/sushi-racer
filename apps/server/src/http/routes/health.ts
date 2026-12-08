import { Router } from 'express';
import type { PrismaClient } from '@prisma/client';
import { VERSION } from '../../version';

const DB_TIMEOUT_MS = 2000;

/** R04 – answers 503 when the database does not answer within 2 s. */
export function healthRouter(
  prisma: Pick<PrismaClient, '$queryRawUnsafe'>,
  timeoutMs = DB_TIMEOUT_MS,
) {
  const r = Router();
  r.get('/health', async (_req, res) => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const db = await Promise.race([
      prisma.$queryRawUnsafe('SELECT 1').then(
        () => true,
        () => false,
      ),
      new Promise<boolean>((resolve) => {
        timer = setTimeout(() => resolve(false), timeoutMs);
      }),
    ]);
    clearTimeout(timer);
    res.status(db ? 200 : 503).json({
      ok: db,
      db,
      version: VERSION,
      uptimeSec: Math.round(process.uptime()),
    });
  });
  return r;
}

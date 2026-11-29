import { Router } from 'express';
import { z } from 'zod';
import { KEYSTAT_MAX_ITEMS, mergeStat, type KeyAggregate } from '@sushi/shared';
import type { Deps } from '../../deps';
import { HttpError } from '../errors';

const total = z.number().finite().min(0).max(1e9);
const bodySchema = z.object({
  items: z
    .array(
      z.object({
        item: z
          .string()
          .min(1)
          .max(2)
          .transform((s) => s.toLowerCase()),
        attempts: total,
        errors: total,
        totalMs: total,
        samples: total,
      }),
    )
    .max(KEYSTAT_MAX_ITEMS),
});

/** Your typing history. Guests keep theirs in the browser, so these need an account. */
export function keystatsRouter(deps: Deps) {
  const { prisma } = deps;
  const r = Router();

  function account(identity: { kind: string; id: string }): string {
    if (identity.kind !== 'user') {
      throw new HttpError(401, 'UNAUTHENTICATED', 'Sign in to keep your typing history.');
    }
    return identity.id;
  }

  r.get('/keystats', async (req, res) => {
    const userId = account(req.identity);
    const items = await prisma.keyStat.findMany({
      where: { userId },
      select: { item: true, attempts: true, errors: true, totalMs: true, samples: true },
      orderBy: { item: 'asc' },
    });
    res.json({ items });
  });

  r.post('/keystats', async (req, res) => {
    const userId = account(req.identity);
    const { items } = bodySchema.parse(req.body);
    await prisma.$transaction(
      async (tx) => {
        const rows = await tx.keyStat.findMany({
          where: { userId, item: { in: items.map((i) => i.item) } },
        });
        const merged = new Map<string, KeyAggregate>(rows.map((row) => [row.item, row]));
        for (const add of items) {
          merged.set(add.item, mergeStat(merged.get(add.item) ?? null, add));
        }
        for (const item of new Set(items.map((i) => i.item))) {
          const m = merged.get(item);
          if (!m) continue;
          const data = {
            attempts: m.attempts,
            errors: m.errors,
            totalMs: m.totalMs,
            samples: m.samples,
          };
          await tx.keyStat.upsert({
            where: { userId_item: { userId, item } },
            create: { userId, item, ...data },
            update: data,
          });
        }
      },
      { timeout: 20_000 },
    );
    res.json({ ok: true });
  });

  r.post('/keystats/clear', async (req, res) => {
    const userId = account(req.identity);
    await prisma.keyStat.deleteMany({ where: { userId } });
    res.json({ ok: true });
  });

  return r;
}

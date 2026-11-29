import { randomUUID } from 'node:crypto';
import type { Theme } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import {
  contrastProblems,
  parseThemeSpec,
  THEMES_PER_USER,
  type ThemeDTO,
  type ThemeSpec,
  type ThemesDTO,
} from '@sushi/shared';
import { writeAudit } from '../../admin/audit';
import { isAdmin } from '../../auth/requireAdmin';
import type { Deps } from '../../deps';
import { HttpError, notFound } from '../errors';

const SHARED_SHOWN = 100;

const idSchema = z.string().min(1).max(64);
const bodySchema = z.object({
  /** one of your themes, to change it */
  id: idSchema.optional(),
  /** checked by `parseThemeSpec` */
  spec: z.unknown(),
  shared: z.boolean(),
});

type Row = Theme & { owner: { username: string } };

/** A stored theme, or nothing if what is stored no longer passes the checks. */
function toDTO(row: Row): ThemeDTO[] {
  let stored: unknown;
  try {
    stored = JSON.parse(row.spec);
  } catch {
    return [];
  }
  const spec = parseThemeSpec(stored);
  if ('error' in spec) return [];
  return [{ id: row.id, spec, shared: row.shared, owner: row.owner.username }];
}

function checkedSpec(value: unknown, shared: boolean): ThemeSpec {
  const spec = parseThemeSpec(value);
  if ('error' in spec) throw new HttpError(400, 'VALIDATION', spec.error);
  const problems = shared ? contrastProblems(spec.colors) : [];
  if (problems.length > 0) {
    throw new HttpError(
      400,
      'VALIDATION',
      `Too hard to read to be shared: ${problems.join('; ')}.`,
    );
  }
  return spec;
}

/** Themes players made: your own, and those shared on this server. */
export function themesRouter(deps: Deps) {
  const { prisma } = deps;
  const r = Router();
  const withOwner = { owner: { select: { username: true } } } as const;

  function account(identity: { kind: string; id: string }): string {
    if (identity.kind !== 'user') {
      throw new HttpError(401, 'UNAUTHENTICATED', 'Sign in to save themes.');
    }
    return identity.id;
  }

  r.get('/themes', async (req, res) => {
    const ownerId = req.identity.kind === 'user' ? req.identity.id : null;
    const [mine, shared] = await Promise.all([
      ownerId
        ? prisma.theme.findMany({
            where: { ownerId },
            orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
            include: withOwner,
          })
        : [],
      prisma.theme.findMany({
        where: { shared: true },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: SHARED_SHOWN,
        include: withOwner,
      }),
    ]);
    const body: ThemesDTO = { mine: mine.flatMap(toDTO), shared: shared.flatMap(toDTO) };
    res.json(body);
  });

  r.post('/themes', async (req, res) => {
    const ownerId = account(req.identity);
    const { id, spec: raw, shared } = bodySchema.parse(req.body);
    const spec = checkedSpec(raw, shared);
    /** the stored theme carries the id of its row, whatever it said before */
    const data = (rowId: string) => ({
      name: spec.name,
      spec: JSON.stringify({ ...spec, id: rowId }),
      shared,
    });

    const row = await prisma.$transaction(async (tx) => {
      if (id !== undefined) {
        const own = await tx.theme.findFirst({ where: { id, ownerId } });
        if (!own) throw notFound('No such theme');
        return tx.theme.update({ where: { id }, data: data(id), include: withOwner });
      }
      if ((await tx.theme.count({ where: { ownerId } })) >= THEMES_PER_USER) {
        throw new HttpError(400, 'VALIDATION', `You can keep at most ${THEMES_PER_USER} themes.`);
      }
      const rowId = randomUUID();
      return tx.theme.create({
        data: { id: rowId, ownerId, ...data(rowId) },
        include: withOwner,
      });
    });
    res.json({ theme: toDTO(row)[0] });
  });

  r.post('/themes/:id/delete', async (req, res) => {
    const userId = account(req.identity);
    const id = idSchema.parse(req.params.id);
    const theme = await prisma.theme.findUnique({ where: { id }, include: withOwner });
    const own = theme?.ownerId === userId;
    // to anyone but the owner and the admins it does not exist
    if (!theme || (!own && !(await isAdmin(prisma, req.identity)))) {
      throw notFound('No such theme');
    }
    await prisma.theme.delete({ where: { id } });
    if (!own) {
      await writeAudit(prisma, userId, 'theme.delete', `${theme.name} (${theme.owner.username})`);
    }
    res.json({ ok: true });
  });

  return r;
}

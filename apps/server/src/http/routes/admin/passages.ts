import { Router } from 'express';
import { z } from 'zod';
import { ADMIN_PAGE_SIZE, type AdminPassagesDTO } from '@sushi/shared';
import { writeAudit } from '../../../admin/audit';
import type { Deps } from '../../../deps';
import { HttpError, notFound } from '../../errors';
import { listQuery } from './query';

const query = listQuery.extend({ kind: z.enum(['prose', 'code']).optional() });
const disabledBody = z.object({ disabled: z.boolean() });

/** The passage list and its on/off switches. */
export function adminPassagesRouter(deps: Deps) {
  const { prisma, passages } = deps;
  const r = Router();

  r.get('/passages', async (req, res) => {
    const { q, kind, page } = query.parse(req.query);
    const where = {
      ...(kind ? { kind } : {}),
      ...(q ? { OR: [{ title: { contains: q } }, { author: { contains: q } }] } : {}),
    };
    const [total, rows] = await Promise.all([
      prisma.passage.count({ where }),
      prisma.passage.findMany({
        where,
        orderBy: [{ title: 'asc' }, { id: 'asc' }],
        skip: (page - 1) * ADMIN_PAGE_SIZE,
        take: ADMIN_PAGE_SIZE,
      }),
    ]);
    const body: AdminPassagesDTO = {
      total,
      passages: rows.map((p) => ({
        id: p.id,
        title: p.title,
        author: p.author,
        text: p.text,
        kind: p.kind === 'code' ? 'code' : 'prose',
        language: p.language,
        source: p.source === 'studio' ? 'studio' : 'builtin',
        active: p.active,
        disabled: p.disabled,
        difficulty: p.difficulty,
      })),
    };
    res.json(body);
  });

  r.post('/passages/:id/disabled', async (req, res) => {
    const { disabled } = disabledBody.parse(req.body);
    const id = z.string().max(100).parse(req.params.id);
    const passage = await prisma.passage.findUnique({ where: { id } });
    if (!passage) throw notFound('Passage not found');
    if (disabled && passage.kind === 'prose') {
      const others = await prisma.passage.count({
        where: { id: { not: id }, kind: 'prose', active: true, disabled: false },
      });
      if (others === 0) {
        throw new HttpError(409, 'BAD_STATE', 'At least one passage must stay on.');
      }
    }
    await prisma.passage.update({ where: { id }, data: { disabled } });
    await passages.reload();
    const action = disabled ? 'passage.disable' : 'passage.enable';
    await writeAudit(prisma, req.identity.id, action, passage.title);
    res.json({ ok: true });
  });

  return r;
}

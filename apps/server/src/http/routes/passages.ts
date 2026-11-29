import { Router } from 'express';
import { z } from 'zod';
import { CODE_LANGUAGES } from '@sushi/shared';
import type { Deps } from '../../deps';
import { toDTO } from '../../passages/passageService';
import { notFound } from '../errors';

const querySchema = z.object({
  exclude: z
    .string()
    .optional()
    .transform((v) => (v ? v.split(',').filter(Boolean).slice(0, 10) : [])),
  id: z.string().max(100).optional(),
  difficulty: z.coerce.number().int().min(1).max(5).optional(),
  kind: z.enum(['prose', 'code']).optional(),
  language: z.enum(CODE_LANGUAGES).optional(),
});

/** ARCH A7 – GET /api/passages/random?exclude=a,b&difficulty=3 or ?id=<passageId> */
export function passagesRouter(deps: Deps) {
  const r = Router();
  r.get('/passages/random', (req, res) => {
    const { exclude, id, ...filter } = querySchema.parse(req.query);
    if (id) {
      const p = deps.passages.getById(id);
      if (!p) throw notFound('Passage not found');
      res.json({ passage: toDTO(p) });
      return;
    }
    if (!deps.passages.has(filter)) throw notFound('No such passages');
    res.json({ passage: toDTO(deps.passages.random(exclude, Math.random, filter)) });
  });
  return r;
}

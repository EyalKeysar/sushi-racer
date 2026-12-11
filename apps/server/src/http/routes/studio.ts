import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import {
  difficulty,
  normalizeText,
  splitPassages,
  STUDIO_MAX_PASSAGES,
  STUDIO_MAX_TEXT_CHARS,
  stripGutenberg,
  validatePassage,
  type StudioPassagesDTO,
  type StudioPreviewDTO,
} from '@sushi/shared';
import { isAdmin } from '../../auth/requireAdmin';
import type { Deps } from '../../deps';
import { keepOnePlayable } from '../../passages/keepOnePlayable';
import { HttpError, notFound } from '../errors';
import { createRateLimiter } from '../rateLimit';

const previewBody = z.object({ text: z.string().min(1).max(STUDIO_MAX_TEXT_CHARS) });

const publishBody = z.object({
  title: z.string().trim().min(1).max(100),
  author: z.string().trim().min(1).max(100),
  year: z.number().int().min(-3000).max(2100),
  passages: z
    .array(z.object({ text: z.string().max(10_000) }))
    .min(1)
    .max(STUDIO_MAX_PASSAGES),
});

/** The passage studio: preview an import, publish it, and manage what you published. */
export function studioRouter(deps: Deps) {
  const { prisma, passages } = deps;
  const r = Router();
  // imports are large and every account may use the studio when the settings say so
  const changes = createRateLimiter({
    name: 'studio',
    max: 60,
    windowMs: 10 * 60 * 1000,
    message: 'That is a lot of imports at once. Wait a few minutes and try again.',
  });
  r.use((req, _res, next) => {
    if (req.method === 'POST') {
      changes.check(req.identity.id);
      changes.hit(req.identity.id);
    }
    next();
  });

  r.post('/preview', (req, res) => {
    const { text } = previewBody.parse(req.body);
    const split = splitPassages(normalizeText(stripGutenberg(text)));
    const body: StudioPreviewDTO = {
      passages: split.passages
        .slice(0, STUDIO_MAX_PASSAGES)
        .map((t) => ({ text: t, difficulty: difficulty(t) })),
      dropped: split.dropped,
    };
    res.json(body);
  });

  r.post('/publish', async (req, res) => {
    const { title, author, year, passages: texts } = publishBody.parse(req.body);
    for (const [i, p] of texts.entries()) {
      const problem = validatePassage(p);
      if (problem) throw new HttpError(400, 'VALIDATION', `Passage ${i + 1}: ${problem}`);
    }
    await prisma.passage.createMany({
      data: texts.map(({ text }) => ({
        id: `s-${randomUUID()}`,
        title,
        author,
        year,
        text,
        charCount: text.length,
        source: 'studio',
        createdById: req.identity.id,
        difficulty: difficulty(text),
      })),
    });
    await passages.reload();
    res.status(201).json({ created: texts.length });
  });

  r.get('/mine', async (req, res) => {
    const all = await isAdmin(prisma, req.identity);
    const rows = await prisma.passage.findMany({
      where: { source: 'studio', ...(all ? {} : { createdById: req.identity.id }) },
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
    });
    const body: StudioPassagesDTO = {
      passages: rows.map((p) => ({
        id: p.id,
        title: p.title,
        author: p.author,
        year: p.year,
        text: p.text,
        difficulty: p.difficulty,
        disabled: p.disabled,
      })),
    };
    res.json(body);
  });

  r.post('/passages/:id/delete', async (req, res) => {
    const id = z.string().max(100).parse(req.params.id);
    const passage = await prisma.passage.findUnique({
      where: { id },
      include: { _count: { select: { races: true, dailies: true } } },
    });
    const mine = passage?.createdById === req.identity.id;
    if (!passage || passage.source !== 'studio') throw notFound('Passage not found');
    if (!mine && !(await isAdmin(prisma, req.identity))) throw notFound('Passage not found');
    await keepOnePlayable(prisma, passage);
    // history keeps pointing at it, so a used passage is only switched off
    const removed = passage._count.races === 0 && passage._count.dailies === 0;
    if (removed) await prisma.passage.delete({ where: { id } });
    else await prisma.passage.update({ where: { id }, data: { disabled: true } });
    await passages.reload();
    res.json({ removed });
  });

  return r;
}

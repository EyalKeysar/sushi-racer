import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { accuracy, decodeRules, isRanked, round2, wpm, type FinishResultDTO } from '@sushi/shared';
import type { Deps } from '../../deps';
import { notFound } from '../errors';

const bodySchema = z
  .object({
    passageId: z.string().min(1).max(100),
    durationMs: z.number().int().min(1000).max(3_600_000),
    totalKeystrokes: z.number().int().min(0).max(100_000),
    correctKeystrokes: z.number().int().min(0).max(100_000),
    rules: z.string().max(100).default(''),
  })
  .refine((b) => b.correctKeystrokes <= b.totalKeystrokes, {
    message: 'correctKeystrokes cannot exceed totalKeystrokes',
    path: ['correctKeystrokes'],
  });

/** ARCH A8 – POST /api/practice/results (trusted, no anti-cheat). */
export function practiceRouter(deps: Deps) {
  const r = Router();
  r.post('/practice/results', async (req, res) => {
    const body = bodySchema.parse(req.body);
    const passage = deps.passages.getById(body.passageId);
    if (!passage) throw notFound('Passage not found');

    const result: FinishResultDTO = {
      place: null,
      wpm: round2(wpm(passage.charCount, body.durationMs)),
      accuracy: round2(accuracy(body.correctKeystrokes, body.totalKeystrokes)),
      durationMs: body.durationMs,
    };
    const id = req.identity;
    const now = new Date();

    await deps.results.recordRace({
      id: randomUUID(),
      mode: 'PRACTICE',
      roomCode: null,
      passageId: passage.id,
      racerCount: 1,
      startedAt: new Date(now.getTime() - body.durationMs),
      endedAt: now,
      results: [
        {
          userId: id.kind === 'user' ? id.id : null,
          guestId: id.kind === 'guest' ? id.id : null,
          isBot: false,
          displayName: id.displayName,
          sushi: id.sushi,
          mode: 'PRACTICE',
          rules: body.rules,
          ranked: isRanked(decodeRules(body.rules), 'prose'),
          slot: 0,
          place: null,
          finished: true,
          wpm: result.wpm,
          accuracy: result.accuracy,
          durationMs: result.durationMs,
          progressChars: passage.charCount,
        },
      ],
    });

    res.status(201).json({ result });
  });
  return r;
}

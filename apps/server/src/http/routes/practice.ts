import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import {
  accuracy,
  decodeRules,
  isRanked,
  round2,
  typedChars,
  wpm,
  type FinishResultDTO,
} from '@sushi/shared';
import { unlocksFor } from '../../achievements/evaluate';
import { toDTO } from '../../passages/passageService';
import type { Deps } from '../../deps';
import { notFound } from '../errors';
import { KEYSTROKES, keystrokesAddUp, typedRunShape } from '../typedRun';

const bodySchema = z
  .object({
    ...typedRunShape,
    passageId: z.string().min(1).max(100),
    rules: z.string().max(100).default(''),
  })
  .refine(keystrokesAddUp, KEYSTROKES);

/** ARCH A8 – POST /api/practice/results (trusted, no anti-cheat). */
export function practiceRouter(deps: Deps) {
  const r = Router();
  r.post('/practice/results', async (req, res) => {
    const body = bodySchema.parse(req.body);
    const found = deps.passages.getById(body.passageId);
    if (!found) throw notFound('Passage not found');
    const passage = toDTO(found);
    const length = passage.text.length;

    const result: FinishResultDTO = {
      place: null,
      wpm: round2(wpm(typedChars(passage, length), body.durationMs)),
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
          ranked: isRanked(decodeRules(body.rules), passage.kind),
          textKind: passage.kind,
          language: passage.language,
          slot: 0,
          place: null,
          finished: true,
          wpm: result.wpm,
          accuracy: result.accuracy,
          durationMs: result.durationMs,
          progressChars: length,
        },
      ],
    });

    res.status(201).json({ result, unlocked: await unlocksFor(deps.prisma, id) });
  });
  return r;
}

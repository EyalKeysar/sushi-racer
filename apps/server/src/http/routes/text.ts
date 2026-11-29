import { Router } from 'express';
import { z } from 'zod';
import { buildChunk, splitSentences, TEXT_CHUNK_MIN_CHARS } from '@sushi/shared';
import type { Deps } from '../../deps';

const querySchema = z.object({
  seed: z.coerce.number().int().min(0).max(4_294_967_295),
  index: z.coerce.number().int().min(0).max(100_000),
});

/** GET /api/text/chunk?seed=&index= – one piece of an endless text made from the passages. */
export function textRouter(deps: Deps) {
  const r = Router();
  r.get('/text/chunk', (req, res) => {
    const { seed, index } = querySchema.parse(req.query);
    const sentences = splitSentences(deps.passages.prose().map((p) => p.text));
    res.json({ chunk: buildChunk(sentences, seed, index, TEXT_CHUNK_MIN_CHARS) });
  });
  return r;
}

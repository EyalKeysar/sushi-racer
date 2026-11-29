import { Router } from 'express';
import { z } from 'zod';
import { unlocksFor } from '../../achievements/evaluate';
import { dailyBoard, dailyStatus, finishDaily, startDaily } from '../../daily/daily';
import type { Deps } from '../../deps';
import { KEYSTROKES, keystrokesAddUp, typedRunShape } from '../typedRun';

const finishSchema = z.object(typedRunShape).refine(keystrokesAddUp, KEYSTROKES);
const boardQuery = z.object({ day: z.enum(['today', 'yesterday']).default('today') });

/** The Daily Special API. */
export function dailyRouter(deps: Deps) {
  const r = Router();
  r.get('/daily', async (req, res) => {
    res.json(await dailyStatus(deps.prisma, req.identity));
  });
  r.post('/daily/start', async (req, res) => {
    res.json(await startDaily(deps, req.identity));
  });
  r.post('/daily/finish', async (req, res) => {
    const run = finishSchema.parse(req.body);
    const finished = await finishDaily(deps, req.identity, run);
    res.json({ ...finished, unlocked: await unlocksFor(deps.prisma, req.identity) });
  });
  r.get('/daily/board', async (req, res) => {
    const { day } = boardQuery.parse(req.query);
    const viewer = req.identity.kind === 'user' ? req.identity.id : null;
    res.json(await dailyBoard(deps.prisma, day, viewer));
  });
  return r;
}

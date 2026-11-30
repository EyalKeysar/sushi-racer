import { Router } from 'express';
import { z } from 'zod';
import { parseRunState, RUN_MAX_BYTES, type RunState } from '@sushi/shared';
import type { Deps } from '../../deps';
import { HttpError } from '../errors';

const bodySchema = z.object({ run: z.unknown() });

function readStored(text: string): RunState | null {
  try {
    return parseRunState(JSON.parse(text));
  } catch {
    return null;
  }
}

/** The Sushi Run you have not finished. Guests keep theirs in the browser. */
export function runRouter(deps: Deps) {
  const { prisma } = deps;
  const r = Router();

  function account(identity: { kind: string; id: string }): string {
    if (identity.kind !== 'user') {
      throw new HttpError(401, 'UNAUTHENTICATED', 'Sign in to keep your run on this server.');
    }
    return identity.id;
  }

  r.get('/run', async (req, res) => {
    const userId = account(req.identity);
    const saved = await prisma.savedRun.findUnique({ where: { userId } });
    res.json({ run: saved ? readStored(saved.state) : null });
  });

  r.post('/run', async (req, res) => {
    const userId = account(req.identity);
    const run = parseRunState(bodySchema.parse(req.body).run);
    if (!run) throw new HttpError(400, 'VALIDATION', 'That is not a run this server can keep.');
    const state = JSON.stringify(run);
    if (Buffer.byteLength(state) > RUN_MAX_BYTES) {
      throw new HttpError(413, 'VALIDATION', 'That is too large.');
    }
    await prisma.savedRun.upsert({
      where: { userId },
      create: { userId, state },
      update: { state },
    });
    res.json({ ok: true });
  });

  r.post('/run/clear', async (req, res) => {
    const userId = account(req.identity);
    await prisma.savedRun.deleteMany({ where: { userId } });
    res.json({ ok: true });
  });

  return r;
}

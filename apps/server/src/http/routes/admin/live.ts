import { Router } from 'express';
import { z } from 'zod';
import {
  NOTICE_MAX_LENGTH,
  NOTICE_MAX_MINUTES,
  type LiveDTO,
  type ServerNotice,
} from '@sushi/shared';
import { writeAudit } from '../../../admin/audit';
import { liveRaces } from '../../../admin/liveRaces';
import type { LiveServices } from '../../../app';
import type { Deps } from '../../../deps';
import { endRace, kickRacer } from '../../../race/raceAdmin';

const channel = z.string().max(100);
const kickSchema = z.object({ racerId: z.string().min(1).max(100) });
const noticeSchema = z.object({
  message: z.string().trim().min(1).max(NOTICE_MAX_LENGTH),
  minutes: z.number().int().min(1).max(NOTICE_MAX_MINUTES),
});

/** Live races and broadcasts. */
export function adminLiveRouter(deps: Deps, { io, manager }: LiveServices) {
  const r = Router();
  const audit = (adminId: string, action: string, target = '') =>
    writeAudit(deps.prisma, adminId, action, target);

  r.get('/live', (_req, res) => {
    const body: LiveDTO = { races: liveRaces(manager), notice: manager.currentNotice() };
    res.json(body);
  });

  r.post('/races/:channelId/end', async (req, res) => {
    const race = endRace(manager, channel.parse(req.params.channelId));
    await audit(req.identity.id, 'race.end', race.roomCode ?? race.channelId);
    res.json({ ok: true });
  });

  r.post('/races/:channelId/kick', async (req, res) => {
    const { racerId } = kickSchema.parse(req.body);
    const name = kickRacer(manager, channel.parse(req.params.channelId), racerId);
    await audit(req.identity.id, 'race.kick', name);
    res.json({ ok: true });
  });

  r.post('/notice', async (req, res) => {
    const { message, minutes } = noticeSchema.parse(req.body);
    const notice: ServerNotice = { message, expiresAt: Date.now() + minutes * 60_000 };
    manager.setNotice(notice);
    io.emit('server:notice', notice);
    await audit(req.identity.id, 'notice.send', message);
    res.json({ notice });
  });

  r.post('/notice/clear', async (req, res) => {
    manager.setNotice(null);
    io.emit('server:notice', null);
    await audit(req.identity.id, 'notice.clear');
    res.json({ ok: true });
  });

  return r;
}

import { Router } from 'express';
import { VERSION } from '../../version';

export function healthRouter() {
  const r = Router();
  r.get('/health', (_req, res) => {
    res.json({ ok: true, version: VERSION, uptimeSec: Math.round(process.uptime()) });
  });
  return r;
}

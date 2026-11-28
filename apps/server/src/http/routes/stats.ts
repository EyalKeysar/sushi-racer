import { Router } from 'express';

export interface LiveStatsSource {
  stats(): { racesRunning: number; racersOnline: number };
}

/** ARCH A11 – GET /api/stats/live */
export function statsRouter(source: LiveStatsSource | null) {
  const r = Router();
  r.get('/stats/live', (_req, res) => {
    res.json(source ? source.stats() : { racesRunning: 0, racersOnline: 0 });
  });
  return r;
}

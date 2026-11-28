import { z } from 'zod';

const empty = z.object({}).passthrough();
const count = z.number().int().min(0).max(100_000);

/** zod schemas for every client→server payload (ARCH §10). */
export const schemas = {
  'time:sync': z.object({ clientNow: z.number() }),
  'queue:join': empty,
  'race:leave': empty,
  'race:resync': z.object({ raceId: z.string().max(100), channelId: z.string().max(100) }),
  'race:progress': z.object({
    raceId: z.string().max(100),
    committed: count,
    progressChars: count,
  }),
  'race:finish': z
    .object({
      raceId: z.string().max(100),
      totalKeystrokes: count,
      correctKeystrokes: count,
    })
    .refine((p) => p.correctKeystrokes <= p.totalKeystrokes),
};

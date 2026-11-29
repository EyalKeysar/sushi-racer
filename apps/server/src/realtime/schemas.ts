import { z } from 'zod';
import { CODE_LANGUAGES, FOG_LEVELS } from '@sushi/shared';

const empty = z.object({}).passthrough();
const count = z.number().int().min(0).max(100_000);

/** zod schemas for every client→server payload (ARCH §10). */
export const schemas = {
  'time:sync': z.object({ clientNow: z.number() }),
  'queue:join': empty,
  'race:spectate': empty,
  'race:leave': empty,
  // the code is normalized and checked by Rooms, so a malformed one reads as "Room not found"
  'room:create': empty,
  'room:join': z.object({ code: z.string().max(20), spectator: z.boolean().optional() }),
  'room:addBot': empty,
  'room:removeBot': z.object({ racerId: z.string().max(100) }),
  'room:start': empty,
  'room:setRules': z.object({
    suddenDeath: z.boolean(),
    fog: z.enum(FOG_LEVELS).nullable(),
    language: z.enum(CODE_LANGUAGES).nullable().default(null),
  }),
  'room:rematch': empty,
  'race:emote': z.object({ emoteId: z.string().max(40) }),
  'race:resync': z.object({ raceId: z.string().max(100), channelId: z.string().max(100) }),
  'race:progress': z.object({
    raceId: z.string().max(100),
    committed: count,
    progressChars: count,
  }),
  'race:eliminate': z
    .object({
      raceId: z.string().max(100),
      progressChars: count,
      totalKeystrokes: count,
      correctKeystrokes: count,
    })
    .refine((p) => p.correctKeystrokes <= p.totalKeystrokes),
  'race:finish': z
    .object({
      raceId: z.string().max(100),
      totalKeystrokes: count,
      correctKeystrokes: count,
    })
    .refine((p) => p.correctKeystrokes <= p.totalKeystrokes),
};

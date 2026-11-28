import { z } from 'zod';

/** zod schemas for every client→server payload (ARCH §10). Later tasks add more. */
export const schemas = {
  'time:sync': z.object({ clientNow: z.number() }),
};

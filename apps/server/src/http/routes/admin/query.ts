import { z } from 'zod';

/** `?q=&page=` of an admin list; pages start at 1 */
export const listQuery = z.object({
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).max(100_000).default(1),
});

import type { PrismaClient } from '@prisma/client';
import type { Config } from './config';
import type { PassageService } from './passages/passageService';

/** Shared dependencies passed to route factories and realtime handlers. */
export interface Deps {
  config: Config;
  prisma: PrismaClient;
  passages: PassageService;
}

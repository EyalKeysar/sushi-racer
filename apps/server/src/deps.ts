import type { PrismaClient } from '@prisma/client';
import type { Config } from './config';
import type { PassageService } from './passages/passageService';
import type { ResultRecorder } from './results/recorder';

/** Shared dependencies passed to route factories and realtime handlers. */
export interface Deps {
  config: Config;
  prisma: PrismaClient;
  passages: PassageService;
  /** saves every race and practice run; features hook into it */
  results: ResultRecorder;
}

import { existsSync } from 'node:fs';
import path from 'node:path';
import express, { type Express } from 'express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import type { Deps } from './deps';
import { errorHandler, HttpError } from './http/errors';
import { requireJson } from './http/requireJson';
import { identityMiddleware } from './http/identityMiddleware';
import { healthRouter } from './http/routes/health';
import { meRouter } from './http/routes/me';
import { authRouter } from './http/routes/auth';
import { usersRouter } from './http/routes/users';
import { leaderboardRouter } from './http/routes/leaderboard';
import { passagesRouter } from './http/routes/passages';
import { practiceRouter } from './http/routes/practice';
import { statsRouter, type LiveStatsSource } from './http/routes/stats';

/** Bound after the realtime layer starts (the app is created before the HTTP server). */
export interface LiveStatsRef extends LiveStatsSource {
  source: LiveStatsSource | null;
}

export function createApp(deps: Deps): Express & { liveStats: LiveStatsRef } {
  const liveStats: LiveStatsRef = {
    source: null,
    stats() {
      return this.source ? this.source.stats() : { racesRunning: 0, racersOnline: 0 };
    },
  };
  const { config } = deps;
  const app = express();
  app.disable('x-powered-by');
  if (config.TRUST_PROXY) app.set('trust proxy', 1);

  app.use(
    helmet({
      hsts: false,
      contentSecurityPolicy: {
        directives: {
          'upgrade-insecure-requests': null,
          'img-src': ["'self'", 'data:'],
          'connect-src': ["'self'", 'ws:', 'wss:'],
        },
      },
    }),
  );

  const api = express.Router();
  api.use(express.json({ limit: '64kb' }));
  api.use(cookieParser());
  api.use(requireJson);
  api.use(healthRouter()); // before identity: health checks don't create guests
  api.use(identityMiddleware(deps));
  api.use(meRouter(deps));
  api.use(authRouter(deps));
  api.use(usersRouter(deps));
  api.use(leaderboardRouter(deps));
  api.use(passagesRouter(deps));
  api.use(practiceRouter(deps));
  api.use(statsRouter(liveStats));
  api.use((_req, _res, next) => next(new HttpError(404, 'NOT_FOUND', 'Not found')));
  app.use('/api', api);

  if (config.NODE_ENV === 'production') {
    const dist = config.WEB_DIST_DIR;
    const indexHtml = path.join(dist, 'index.html');
    app.use(express.static(dist, { maxAge: '1y', index: false }));
    app.get(/^(?!\/(api|socket\.io)(\/|$)).*/, (_req, res, next) => {
      if (!existsSync(indexHtml)) {
        next(new HttpError(404, 'NOT_FOUND', 'Web app is not built. Run npm run build.'));
        return;
      }
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(indexHtml);
    });
  }

  app.use(errorHandler);
  return Object.assign(app, { liveStats });
}

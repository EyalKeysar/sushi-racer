import { existsSync } from 'node:fs';
import path from 'node:path';
import express, { type Express } from 'express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import type { Deps } from './deps';
import { errorHandler, HttpError } from './http/errors';
import { requireJson } from './http/requireJson';
import { requestLog } from './http/requestLog';
import { requireAllowedHost, requireSameOrigin } from './http/origin';
import { identityMiddleware } from './http/identityMiddleware';
import { healthRouter } from './http/routes/health';
import { meRouter } from './http/routes/me';
import { passwordRouter } from './http/routes/password';
import { authRouter } from './http/routes/auth';
import { usersRouter } from './http/routes/users';
import { leaderboardRouter } from './http/routes/leaderboard';
import { passagesRouter } from './http/routes/passages';
import { practiceRouter } from './http/routes/practice';
import { gamesRouter } from './http/routes/games';
import { dailyRouter } from './http/routes/daily';
import { textRouter } from './http/routes/text';
import { settingsRouter } from './http/routes/settings';
import { keystatsRouter } from './http/routes/keystats';
import { adminRouter } from './http/routes/admin';
import { requireAdmin } from './auth/requireAdmin';
import { requireStudio } from './auth/requireStudio';
import { studioRouter } from './http/routes/studio';
import { statsRouter } from './http/routes/stats';
import { themesRouter } from './http/routes/themes';
import { achievementsRouter } from './http/routes/achievements';
import { runRouter } from './http/routes/run';
import type { RaceManager } from './race/RaceManager';
import type { SrServer } from './realtime/io';

/** The realtime services the API can read; absent when the app runs on its own (tests). */
export interface LiveServices {
  io: SrServer;
  manager: RaceManager;
}

export function createApp(deps: Deps, live?: LiveServices): Express {
  const { config } = deps;
  const app = express();
  app.disable('x-powered-by');
  if (config.TRUST_PROXY) app.set('trust proxy', 1);
  // S02 – before anything else, static files included
  app.use(requireAllowedHost(config));

  app.use(
    helmet({
      hsts: false,
      contentSecurityPolicy: {
        directives: {
          'upgrade-insecure-requests': null,
          'img-src': ["'self'", 'data:'],
          // R13 – sockets only to this server ('self' covers ws: and wss: on the same host)
          'connect-src': ["'self'"],
        },
      },
    }),
  );

  const api = express.Router();
  api.use(requestLog);
  api.use(requireSameOrigin(config));
  // imports are large; the parser below skips a body this one has already read
  api.use('/studio', express.json({ limit: '6mb' }));
  api.use(express.json({ limit: '64kb' }));
  api.use(cookieParser());
  api.use(requireJson);
  api.use(healthRouter(deps.prisma)); // before identity: health checks don't create guests
  api.use(identityMiddleware(deps));
  api.use(meRouter(deps));
  api.use(passwordRouter(deps, live));
  api.use(authRouter(deps, live));
  api.use(usersRouter(deps));
  api.use(leaderboardRouter(deps));
  api.use(passagesRouter(deps));
  api.use(practiceRouter(deps));
  api.use(gamesRouter(deps));
  api.use(dailyRouter(deps));
  api.use(textRouter(deps));
  api.use(settingsRouter(deps));
  api.use(keystatsRouter(deps));
  api.use(themesRouter(deps));
  api.use(achievementsRouter(deps));
  api.use(runRouter(deps));
  api.use('/admin', requireAdmin(deps), adminRouter(deps, live));
  api.use('/studio', requireStudio(deps), studioRouter(deps));
  api.use(statsRouter(live?.manager ?? null));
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
  return app;
}

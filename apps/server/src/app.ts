import { existsSync } from 'node:fs';
import path from 'node:path';
import express, { type Express, type Router } from 'express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { config as defaultConfig, type Config } from './config';
import { errorHandler, HttpError } from './http/errors';
import { requireJson } from './http/requireJson';
import { healthRouter } from './http/routes/health';

export interface AppOptions {
  config?: Config;
  /** extra routers mounted under /api (added by later tasks) */
  apiRouters?: Router[];
}

export function createApp(opts: AppOptions = {}): Express {
  const config = opts.config ?? defaultConfig;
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
  api.use(healthRouter());
  for (const r of opts.apiRouters ?? []) api.use(r);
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

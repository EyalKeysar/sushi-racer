import http from 'node:http';
import { config } from './config';
import { createApp } from './app';
import { log } from './logger';

async function main() {
  const app = createApp();
  const server = http.createServer(app);

  server.listen(config.PORT, config.HOST, () => {
    log.info(`Sushi Racer listening on http://${config.HOST}:${config.PORT}`);
  });

  const shutdown = (signal: string) => {
    log.info('Shutting down', { signal });
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 3000).unref();
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

main().catch((err) => {
  log.error('Fatal startup error', { err: err instanceof Error ? err.stack : String(err) });
  process.exit(1);
});

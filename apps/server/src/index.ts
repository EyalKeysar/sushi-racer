import { config } from './config';
import { log } from './logger';
import { enableWal, prisma } from './db';
import { PassageService } from './passages/passageService';
import { createResultRecorder } from './results/recorder';
import { createServer } from './server';
import { createSettings } from './settings/settings';

async function main() {
  await enableWal();
  const passages = new PassageService(prisma, config.SR_FIXED_PASSAGE_ID);
  await passages.loadAll();

  const deps = {
    config,
    prisma,
    passages,
    results: createResultRecorder(prisma),
    settings: createSettings(prisma),
  };
  const { server, io } = createServer(deps);

  server.listen(config.PORT, config.HOST, () => {
    log.info(`Sushi Racer listening on http://${config.HOST}:${config.PORT}`);
  });

  const shutdown = (signal: string) => {
    log.info('Shutting down', { signal });
    void io.close();
    server.close(() => {
      void prisma.$disconnect().finally(() => process.exit(0));
    });
    setTimeout(() => process.exit(0), 3000).unref();
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

// A promise nobody awaited failed: log it and carry on.
process.on('unhandledRejection', (reason) => {
  log.error('Unhandled promise rejection', {
    err: reason instanceof Error ? reason.stack : String(reason),
  });
});
// Anything else is a bug we cannot recover from safely: log and exit, so the launcher (offline
// package) or Docker starts a clean server.
process.on('uncaughtException', (err) => {
  log.error('Uncaught exception, exiting', { err: err.stack ?? String(err) });
  process.exit(1);
});

main().catch((err) => {
  log.error('Fatal startup error', { err: err instanceof Error ? err.stack : String(err) });
  process.exit(1);
});

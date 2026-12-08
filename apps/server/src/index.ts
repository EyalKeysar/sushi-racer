import { config } from './config';
import { log } from './logger';
import { enableWal, prisma } from './db';
import { PassageService } from './passages/passageService';
import { createResultRecorder } from './results/recorder';
import { shutDown } from './lifecycle/shutdown';
import { startupProblems } from './lifecycle/startupCheck';
import { maintenanceJobs } from './maintenance/jobs';
import { startJobs } from './maintenance/scheduler';
import { createServer } from './server';
import { createSettings } from './settings/settings';

async function main() {
  // R04 – fail now, with a plain sentence, rather than on the first request
  const problems = await startupProblems({
    prisma,
    production: config.NODE_ENV === 'production',
    webDistDir: config.WEB_DIST_DIR,
  });
  if (problems.length > 0) {
    for (const p of problems) log.error(p);
    await prisma.$disconnect();
    process.exit(1);
  }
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
  const { server, io, manager, raids, closing, pending } = createServer(deps);

  server.listen(config.PORT, config.HOST, () => {
    log.info(`Sushi Racer listening on http://${config.HOST}:${config.PORT}`);
  });

  const stopJobs = startJobs(maintenanceJobs(deps));

  let stopping = false;
  const shutdown = (signal: string) => {
    // a second Ctrl+C stops at once
    if (stopping) process.exit(0);
    stopping = true;
    log.info('Shutting down: waiting for running games', { signal });
    void shutDown({
      closing,
      pending,
      gamesRunning: () => manager.stats().racesRunning + raids.fightsRunning,
      announce: (notice) => {
        manager.setNotice(notice);
        io.emit('server:notice', notice);
      },
      close: async () => {
        stopJobs();
        manager.dispose();
        raids.dispose();
        await io.close();
        server.closeAllConnections();
        await prisma.$disconnect();
        await log.close();
      },
    })
      .catch((err: unknown) => log.error('Shutdown failed', { err: String(err) }))
      .finally(() => process.exit(0));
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

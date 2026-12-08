import http from 'node:http';
import type { Express } from 'express';
import { createApp } from './app';
import type { RaidManager } from './coop/RaidManager';
import type { Deps } from './deps';
import type { RaceManager } from './race/RaceManager';
import type { Closing } from './lifecycle/closing';
import type { PendingWork } from './lifecycle/pendingWork';
import { createRealtime, type SrServer } from './realtime/io';

/**
 * The whole server: HTTP, Socket.IO and the API, ready to `listen`. Realtime comes first because
 * the app needs its services, so requests are forwarded to the app once it exists.
 */
export function createServer(deps: Deps): {
  server: http.Server;
  app: Express;
  io: SrServer;
  manager: RaceManager;
  raids: RaidManager;
  closing: Closing;
  pending: PendingWork;
} {
  let handle: http.RequestListener = (_req, res) => res.writeHead(503).end();
  const server = http.createServer((req, res) => handle(req, res));
  const { io, manager, raids, closing, pending } = createRealtime(server, deps);
  const app = createApp(deps, { io, manager });
  handle = app;
  return { server, app, io, manager, raids, closing, pending };
}

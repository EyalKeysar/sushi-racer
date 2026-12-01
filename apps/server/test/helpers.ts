import type { AddressInfo } from 'node:net';
import request from 'supertest';
import type { Express } from 'express';
import { io as ioClient, type Socket as ClientSocket } from 'socket.io-client';
import type {
  AckResponse,
  ClientToServerEvents,
  Identity,
  ServerToClientEvents,
} from '@sushi/shared';
import { createServer } from '../src/server';
import type { SrServer } from '../src/realtime/io';
import type { RaceManager } from '../src/race/RaceManager';
import type { RaidManager } from '../src/coop/RaidManager';
import { loadConfig } from '../src/config';
import { prisma } from '../src/db';
import type { Deps } from '../src/deps';
import { PassageService } from '../src/passages/passageService';
import { createResultRecorder } from '../src/results/recorder';
import { seedPassages, seedSnippets } from '../src/scripts/seedPassages';
import { createSettings } from '../src/settings/settings';

let seeded = false;

/** Deps backed by the per-run test database (seeded once). */
export async function makeDeps(env: Record<string, string> = {}): Promise<Deps> {
  if (!seeded) {
    await seedPassages(prisma);
    await seedSnippets(prisma);
    seeded = true;
  }
  const config = loadConfig({ ...process.env, ...env });
  const passages = new PassageService(prisma, config.SR_FIXED_PASSAGE_ID);
  await passages.loadAll();
  return {
    config,
    prisma,
    passages,
    results: createResultRecorder(prisma),
    settings: createSettings(prisma),
  };
}

export interface TestServer {
  url: string;
  app: Express;
  io: SrServer;
  manager: RaceManager;
  raids: RaidManager;
  deps: Deps;
  /** GET /api/me with no cookie → a fresh guest; returns its cookie header + identity */
  newGuest(): Promise<{ cookie: string; identity: Identity }>;
  close(): Promise<void>;
}

/** Real HTTP + Socket.IO server on a random port. */
export async function createTestServer(env: Record<string, string> = {}): Promise<TestServer> {
  const deps = await makeDeps(env);
  const { server, app, io, manager, raids } = createServer(deps);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${port}`,
    app,
    io,
    manager,
    raids,
    deps,
    async newGuest() {
      const res = await request(app).get('/api/me');
      return { cookie: cookieHeader(res.headers['set-cookie']), identity: res.body.identity };
    },
    close: () =>
      new Promise<void>((resolve) => {
        raids.dispose();
        void io.close();
        server.close(() => resolve());
      }),
  };
}

export type TestClient = ClientSocket<ServerToClientEvents, ClientToServerEvents>;

/**
 * Connect a socket.io client with the given cookie; resolves once connected.
 * `listen` runs before the connection opens: use it for events the server sends on arrival.
 */
export function connectClient(
  url: string,
  cookie: string,
  listen?: (s: TestClient) => void,
): Promise<TestClient> {
  return new Promise((resolve, reject) => {
    const s: TestClient = ioClient(url, {
      path: '/socket.io',
      transports: ['websocket'],
      extraHeaders: cookie ? { cookie } : {},
      reconnection: false,
      forceNew: true,
    });
    listen?.(s);
    s.once('connect', () => resolve(s));
    s.once('connect_error', (err) => {
      s.close();
      reject(err);
    });
  });
}

/** Emit with ack as a promise. */
export function emitAck<T>(
  s: TestClient,
  event: string,
  payload: unknown,
): Promise<AckResponse<T>> {
  return new Promise((resolve) => {
    (s.emit as (ev: string, p: unknown, ack: (r: AckResponse<T>) => void) => void)(
      event,
      payload,
      resolve,
    );
  });
}

/** Extract `name=value` pairs from a supertest response's set-cookie header. */
export function cookieHeader(setCookie: string[] | string | undefined): string {
  const list = Array.isArray(setCookie) ? setCookie : setCookie ? [setCookie] : [];
  return list.map((c) => c.split(';')[0]).join('; ');
}

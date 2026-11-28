import { loadConfig } from '../src/config';
import { prisma } from '../src/db';
import type { Deps } from '../src/deps';
import { PassageService } from '../src/passages/passageService';
import { seedPassages } from '../src/scripts/seedPassages';

let seeded = false;

/** Deps backed by the per-run test database (seeded once). */
export async function makeDeps(env: Record<string, string> = {}): Promise<Deps> {
  if (!seeded) {
    await seedPassages(prisma);
    seeded = true;
  }
  const config = loadConfig({ ...process.env, ...env });
  const passages = new PassageService(prisma, config.SR_FIXED_PASSAGE_ID);
  await passages.loadAll();
  return { config, prisma, passages };
}

/** Extract `name=value` pairs from a supertest response's set-cookie header. */
export function cookieHeader(setCookie: string[] | string | undefined): string {
  const list = Array.isArray(setCookie) ? setCookie : setCookie ? [setCookie] : [];
  return list.map((c) => c.split(';')[0]).join('; ');
}

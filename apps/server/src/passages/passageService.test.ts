import { beforeAll, describe, expect, it } from 'vitest';
import { prisma } from '../db';
import { seedPassages } from '../scripts/seedPassages';
import { PassageService } from './passageService';

describe('passages', () => {
  beforeAll(async () => {
    await seedPassages(prisma);
  });

  it('seeding is idempotent', async () => {
    await seedPassages(prisma);
    const prose = { kind: 'prose', source: 'builtin' };
    expect(await prisma.passage.count({ where: prose })).toBe(34);
    expect(await prisma.passage.count({ where: { ...prose, active: true } })).toBe(33);
  });

  it('random() never returns an inactive passage', async () => {
    const svc = new PassageService(prisma);
    await svc.loadAll();
    for (let i = 0; i < 200; i++) expect(svc.random().id).not.toBe('test-short');
    expect(svc.getById('test-short')).toBeUndefined();
  });

  it('honours excludes, falling back to any active passage', async () => {
    const svc = new PassageService(prisma);
    await svc.loadAll();
    const active = await prisma.passage.findMany({ where: { active: true, kind: 'prose' } });
    const keep = active[0]!.id;
    const others = active.slice(1).map((p) => p.id);
    expect(svc.random(others).id).toBe(keep);
    const all = active.map((p) => p.id);
    expect(all).toContain(svc.random(all).id);
  });

  it('serves the fixed passage even if inactive', async () => {
    const svc = new PassageService(prisma, 'test-short');
    await svc.loadAll();
    expect(svc.random().id).toBe('test-short');
    expect(svc.getById('test-short')?.text).toBe('Fresh salmon rides the belt to the counter.');
  });
});

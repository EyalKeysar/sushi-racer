import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../app';
import { startDaily } from '../daily/daily';
import { prisma } from '../db';
import { seedPassages } from '../scripts/seedPassages';
import { makeDeps } from '../../test/helpers';
import { PassageService } from './passageService';

const OFF = 'thoreau-walden-1';

describe('playable passages', () => {
  beforeAll(async () => {
    await makeDeps(); // seeds
  });
  afterAll(async () => {
    await prisma.passage.update({ where: { id: OFF }, data: { disabled: false } });
    await prisma.passage.deleteMany({ where: { id: { startsWith: 'play-' } } });
    await prisma.dailyAttempt.deleteMany();
    await prisma.dailySpecial.deleteMany();
  });

  it('never picks a disabled or code passage, and seeding leaves "disabled" alone', async () => {
    await prisma.passage.update({ where: { id: OFF }, data: { disabled: true } });
    const code = 'x = 1\ny = 2\nprint(x + y)  # a tiny program';
    await prisma.passage.create({
      data: {
        id: 'play-code',
        title: 'Code',
        author: 'A',
        year: 2026,
        text: code,
        charCount: code.length,
        kind: 'code',
        language: 'python',
      },
    });
    await seedPassages(prisma);
    expect((await prisma.passage.findUniqueOrThrow({ where: { id: OFF } })).disabled).toBe(true);

    const passages = new PassageService(prisma);
    await passages.loadAll();
    const ids = passages.prose().map((p) => p.id);
    expect(ids.length).toBeGreaterThan(10);
    expect(ids).not.toContain(OFF);
    expect(ids).not.toContain('play-code');
    expect(passages.getById(OFF)).toBeUndefined();
    for (let i = 0; i < 300; i++) expect([OFF, 'play-code']).not.toContain(passages.random().id);

    const deps = await makeDeps();
    const chunk = await request(createApp(deps)).get('/api/text/chunk?seed=1&index=0');
    expect(chunk.body.chunk).not.toContain('print(x');
    await prisma.dailySpecial.deleteMany();
    for (let day = 1; day <= 20; day++) {
      const guest = { kind: 'guest', id: `p${day}`, displayName: 'g', sushi: 'tamago' } as const;
      const { passage } = await startDaily(deps, guest, new Date(2027, 0, day));
      expect(passage.id).not.toBe(OFF);
      expect(passage.id).not.toBe('play-code');
    }
  });
});

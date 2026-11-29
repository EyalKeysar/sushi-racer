import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { prisma } from '../db';
import { log } from '../logger';
import { makeDeps } from '../../test/helpers';
import { createUser } from '../../test/fixtures';
import { createResultRecorder, type RaceRecord, type ResultRow } from './recorder';

function row(slot: number, over: Partial<ResultRow> = {}): ResultRow {
  return {
    userId: null,
    guestId: null,
    isBot: false,
    displayName: `racer ${slot}`,
    sushi: 'tamago',
    mode: 'PUBLIC',
    rules: '',
    ranked: true,
    textKind: 'prose',
    language: null,
    slot,
    place: slot + 1,
    finished: true,
    wpm: 50,
    accuracy: 98,
    durationMs: 20_000,
    progressChars: 100,
    ...over,
  };
}

function record(results: ResultRow[], id: string = randomUUID()): RaceRecord {
  return {
    id,
    mode: 'PUBLIC',
    roomCode: null,
    passageId: 'thoreau-walden-1',
    racerCount: results.length,
    startedAt: new Date(Date.now() - 20_000),
    endedAt: new Date(),
    results,
  };
}

describe('createResultRecorder', () => {
  beforeAll(async () => {
    await makeDeps(); // seeds the passages
  });

  it('writes the race and every result', async () => {
    const user = await createUser('rec');
    const race = record([row(0, { userId: user.id }), row(1, { isBot: true, accuracy: null })]);
    await createResultRecorder(prisma).recordRace(race);

    const saved = await prisma.race.findUniqueOrThrow({
      where: { id: race.id },
      include: { results: { orderBy: { slot: 'asc' } } },
    });
    expect(saved).toMatchObject({ mode: 'PUBLIC', racerCount: 2, roomCode: null });
    expect(saved.results).toHaveLength(2);
    expect(saved.results[0]).toMatchObject({ userId: user.id, isBot: false, wpm: 50 });
    expect(saved.results[1]).toMatchObject({ userId: null, isBot: true, accuracy: null });
  });

  it('gives hooks the distinct user ids only, after the rows exist', async () => {
    const a = await createUser('rec');
    const b = await createUser('rec');
    const recorder = createResultRecorder(prisma);
    const calls: string[] = [];
    let rowsAtHookTime = 0;
    const hook = vi.fn(async () => {
      calls.push('first');
      rowsAtHookTime = await prisma.raceResult.count({ where: { userId: a.id } });
    });
    recorder.onSaved(hook);
    recorder.onSaved(() => {
      calls.push('second');
    });
    const race = record([
      row(0, { userId: a.id }),
      row(1, { isBot: true }),
      row(2, { userId: b.id }),
      row(3, { userId: a.id }),
    ]);
    await recorder.recordRace(race);

    expect(hook).toHaveBeenCalledOnce();
    expect(hook).toHaveBeenCalledWith({ raceId: race.id, mode: 'PUBLIC', userIds: [a.id, b.id] });
    expect(rowsAtHookTime).toBe(2);
    expect(calls).toEqual(['first', 'second']);
  });

  it('contains a failing hook', async () => {
    const error = vi.spyOn(log, 'error').mockImplementation(() => {});
    const recorder = createResultRecorder(prisma);
    const next = vi.fn();
    recorder.onSaved(() => {
      throw new Error('boom');
    });
    recorder.onSaved(() => Promise.reject(new Error('later boom')));
    recorder.onSaved(next);

    await expect(recorder.recordRace(record([row(0)]))).resolves.toBeUndefined();
    expect(next).toHaveBeenCalledOnce();
    expect(error).toHaveBeenCalledTimes(2);
    error.mockRestore();
  });

  it('throws and runs no hook when the write fails', async () => {
    const recorder = createResultRecorder(prisma);
    const hook = vi.fn();
    const race = record([row(0)]);
    await recorder.recordRace(race);
    recorder.onSaved(hook);

    await expect(recorder.recordRace(race)).rejects.toThrow(); // the same id twice
    expect(hook).not.toHaveBeenCalled();
  });
});

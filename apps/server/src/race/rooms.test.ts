import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Identity } from '@sushi/shared';
import { prisma } from '../db';
import { PassageService } from '../passages/passageService';
import { seedPassages } from '../scripts/seedPassages';
import { RaceManager } from './RaceManager';

const guest = (n: number): Identity => ({
  kind: 'guest',
  id: `room${n}`,
  displayName: `Guest ${n}`,
  sushi: 'ebi-nigiri',
});

describe('private rooms', () => {
  let passages: PassageService;
  beforeAll(async () => {
    await seedPassages(prisma);
    passages = new PassageService(prisma);
    await passages.loadAll();
  });
  beforeEach(() => vi.useFakeTimers({ now: 9_000_000 }));
  afterEach(() => vi.useRealTimers());

  function make() {
    const sent: Array<{ socketId: string; event: string; payload: unknown }> = [];
    const onRaceFinished = vi.fn();
    const m = new RaceManager({
      emitter: { toSocket: (socketId, event, payload) => sent.push({ socketId, event, payload }) },
      passages,
      timings: { countdownMs: 5000, lobbyFillMs: 8000 },
      onRaceFinished,
    });
    const { code } = m.rooms.create(guest(1));
    const room = m.rooms.byCode.get(code)!;
    const join = (n: number, spectator = false) => m.rooms.join(guest(n), `s${n}`, code, spectator);
    /** start the race and let the first human finish; bots and others become DNF or finish */
    const playRound = () => {
      m.rooms.start(guest(1), 's1');
      vi.advanceTimersByTime(5000);
      for (const r of room.humans) {
        m.finish(r.identity!, { raceId: room.raceId, totalKeystrokes: 5, correctKeystrokes: 5 });
      }
    };
    return { m, code, room, join, sent, onRaceFinished, playRound };
  }

  it('creates a room, and the creator is host once joined (even if not first)', () => {
    const { code, join } = make();
    expect(code).toMatch(/^[A-HJKMNP-Z2-9]{6}$/);
    const first = join(2);
    expect(first.racers.find((r) => r.isHost)?.racerId).toBe('g:room2');
    join(1);
    const snap = join(2);
    expect(snap.mode).toBe('PRIVATE');
    expect(snap.roomCode).toBe(code);
    expect(snap.racers.find((r) => r.isHost)?.racerId).toBe('g:room1');
  });

  it('accepts a lower-case code and rejects unknown or malformed ones', () => {
    const { m, code } = make();
    expect(m.rooms.join(guest(2), 's2', code.toLowerCase()).you).toBe('g:room2');
    expect(() => m.rooms.join(guest(3), 's3', 'ZZZZZZ')).toThrow('Room not found.');
    expect(() => m.rooms.join(guest(3), 's3', 'ab')).toThrow('Room not found.');
  });

  it('lets only the host start, and only with 2 or more racers', () => {
    const { m, room, join } = make();
    join(1);
    expect(() => m.rooms.start(guest(1), 's1')).toThrow('Need at least 2 racers');
    join(2);
    expect(() => m.rooms.start(guest(2), 's2')).toThrow('Only the host');
    m.rooms.start(guest(1), 's1');
    expect(room.status).toBe('COUNTDOWN');
    expect(() => m.rooms.addBot(guest(1), 's1')).toThrow('already started');
  });

  it('has no fill timer or automatic bots', () => {
    const { room, join } = make();
    join(1);
    vi.advanceTimersByTime(60_000);
    expect(room.status).toBe('WAITING');
    expect(room.racers).toHaveLength(1);
  });

  it('adds bots up to 10 racers and removes them (E16: host + bots can start)', () => {
    const { m, room, join } = make();
    join(1);
    for (let i = 0; i < 9; i++) m.rooms.addBot(guest(1), 's1');
    expect(room.racers).toHaveLength(10);
    expect(new Set(room.racers.map((r) => r.slot)).size).toBe(10);
    expect(() => m.rooms.addBot(guest(1), 's1')).toThrow('full');
    expect(() => join(2)).toThrow('This table is full (10/10).');
    expect(() => m.rooms.removeBot(guest(1), 's1', 'g:room1')).toThrow('No such bot');
    m.rooms.removeBot(guest(1), 's1', 'b:1');
    expect(room.racers).toHaveLength(9);
    m.rooms.start(guest(1), 's1');
    expect(room.status).toBe('COUNTDOWN');
  });

  it('hands the host role to the earliest remaining human when the host leaves (E15)', () => {
    const { m, room, join } = make();
    join(1);
    join(2);
    join(3);
    m.leave(guest(1), 's1');
    expect(room.hostRacerId()).toBe('g:room2');
    m.rooms.start(guest(2), 's2');
    expect(room.status).toBe('COUNTDOWN');
  });

  it('persists the round, stays open, and rematches with a new race id and passage', () => {
    const { m, code, room, join, onRaceFinished, playRound } = make();
    join(1);
    join(2);
    const firstRace = room.raceId;
    const firstPassage = room.passage.id;
    playRound();
    expect(room.status).toBe('FINISHED');
    expect(onRaceFinished).toHaveBeenCalledOnce();
    vi.advanceTimersByTime(120_000); // public races would be gone by now
    expect(m.rooms.byCode.get(code)).toBe(room);

    expect(() => m.rooms.rematch(guest(2), 's2')).toThrow('Only the host');
    m.rooms.rematch(guest(1), 's1');
    expect(room.status).toBe('WAITING');
    expect(room.roomCode).toBe(code);
    expect(room.raceId).not.toBe(firstRace);
    expect(room.passage.id).not.toBe(firstPassage);
    expect(room.racers.map((r) => [r.status, r.progressChars, r.place])).toEqual([
      ['WAITING', 0, null],
      ['WAITING', 0, null],
    ]);
  });

  it('queues late joiners as spectators and seats them on rematch; spectators stay out', () => {
    const { m, room, join } = make();
    join(1);
    join(2);
    m.rooms.start(guest(1), 's1');
    vi.advanceTimersByTime(5000);
    const late = join(3);
    expect(late.you).toBeNull();
    const watcher = join(4, true);
    expect(watcher.spectatorCount).toBe(2);
    for (const n of [1, 2]) {
      m.finish(guest(n), { raceId: room.raceId, totalKeystrokes: 5, correctKeystrokes: 5 });
    }
    m.leave(guest(2), 's2'); // leaves from the results screen
    m.rooms.rematch(guest(1), 's1');
    expect(room.racers.map((r) => r.racerId)).toEqual(['g:room1', 'g:room3']);
    expect(room.racers.map((r) => r.slot)).toEqual([0, 1]);
    expect(room.spectators.size).toBe(1);
    expect(m.raceOf('g:room3')).toBe(room);
    expect(m.raceOf('g:room2')).toBeUndefined();
  });

  it('closes an idle room after 30 minutes, but not while someone is there', () => {
    const { m, code, join } = make();
    vi.advanceTimersByTime(29 * 60_000);
    join(1); // someone arrives just in time
    vi.advanceTimersByTime(60 * 60_000);
    expect(m.rooms.byCode.has(code)).toBe(true);
    m.disconnect('s1');
    vi.advanceTimersByTime(30 * 60_000 - 1000);
    expect(m.rooms.byCode.has(code)).toBe(true);
    vi.advanceTimersByTime(1000);
    expect(m.rooms.byCode.has(code)).toBe(false);
    expect(m.racesByChannel.size).toBe(0);
    expect(() => join(1)).toThrow('Room not found.');
  });

  it('closes a room nobody ever joined', () => {
    const { m, code } = make();
    vi.advanceTimersByTime(30 * 60_000);
    expect(m.rooms.byCode.has(code)).toBe(false);
  });

  it('second tab takes the seat, and the replaced tab leaving does not remove it (E11)', () => {
    const { m, room, join, sent } = make();
    join(1);
    m.rooms.join(guest(1), 's1b', room.roomCode!);
    expect(sent).toContainEqual({
      socketId: 's1',
      event: 'race:error',
      payload: { code: 'REPLACED', message: 'This race continued in another tab.' },
    });
    m.leave(guest(1), 's1');
    expect(room.racer('g:room1')?.socketId).toBe('s1b');
  });

  it('joining a room leaves the public race you were in (E12)', () => {
    const { m, room, join } = make();
    const pub = m.joinPublic(guest(2), 's2');
    join(2);
    expect(m.racesByChannel.has(pub.channelId)).toBe(false);
    expect(m.raceOf('g:room2')).toBe(room);
  });

  it('spectates the newest running public race, or says there is none', () => {
    const { m } = make();
    expect(() => m.spectatePublic('w')).toThrow('No races running right now.');
    const pub = m.joinPublic(guest(5), 's5');
    vi.advanceTimersByTime(8000); // countdown
    const snap = m.spectatePublic('w');
    expect(snap.channelId).toBe(pub.channelId);
    expect(snap.you).toBeNull();
    expect(snap.spectatorCount).toBe(1);
    m.leave(guest(6), 'w');
    expect(m.racesByChannel.get(pub.channelId)!.spectators.size).toBe(0);
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  mulberry32,
  RAID_ATTACK_EVERY_MS,
  type Identity,
  type RaidSnapshot,
  type RaidTask,
} from '@sushi/shared';
import { possibleAttacks, startAttack } from './attacks';
import { Raid } from './Raid';
import { RaidManager } from './RaidManager';
import type { RaidOutcome } from './types';

const person = (n: number): Identity => ({
  kind: 'guest',
  id: `p${n}`,
  displayName: `Player ${n}`,
  sushi: 'tamago',
});
const id = (n: number) => `g:p${n}`;

interface Sent {
  socket: string;
  event: string;
  payload: unknown;
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

function table(players = 3) {
  const sent: Sent[] = [];
  const ends: RaidOutcome[] = [];
  const raid = new Raid({
    code: 'ABC234',
    rng: mulberry32(1),
    emitter: { toSocket: (socket, event, payload) => sent.push({ socket, event, payload }) },
    onEnd: (o) => ends.push(o),
  });
  raid.creatorId = id(1);
  for (let n = 1; n <= players; n++) raid.join(person(n), `s${n}`, 40);
  const states = () => sent.filter((m) => m.event === 'raid:state');
  return { raid, sent, ends, states, last: () => states().at(-1)!.payload as RaidSnapshot };
}

/** a fight that has just begun, with no attack of its own for a long while */
function fight(players = 3) {
  const t = table(players);
  t.raid.start(id(1));
  t.raid.nextAttackAt = Number.MAX_SAFE_INTEGER;
  return t;
}

const wait = (ms: number) => vi.advanceTimersByTime(ms);
const seat = (raid: Raid, n: number) => raid.seat(id(n))!;
const tasks = (raid: Raid, kind: RaidTask['kind']) => raid.tasks.filter((t) => t.kind === kind);
const err = (fn: () => void) => {
  try {
    fn();
  } catch (e) {
    return (e as { code: string }).code;
  }
  return 'ok';
};

describe('the lobby', () => {
  it('seats six and sizes the chef to the team', () => {
    const { raid, last } = table(6);
    expect(last()).toMatchObject({ status: 'LOBBY', hp: 2400, maxHp: 2400 });
    expect(err(() => raid.join(person(7), 's7', 40))).toBe('ROOM_FULL');
    expect(last().players.map((p) => p.isHost)).toEqual([true, false, false, false, false, false]);
  });

  it('lets only the host start, and passes hosting on', () => {
    const { raid } = table(3);
    expect(err(() => raid.start(id(2)))).toBe('NOT_HOST');
    raid.disconnect(id(1));
    expect(raid.hostId()).toBe(id(2));
    raid.join(person(1), 's1b', 40);
    expect(raid.hostId()).toBe(id(1));
    raid.start(id(1));
    expect(err(() => raid.start(id(1)))).toBe('BAD_STATE');
    expect(err(() => raid.rematch(id(1)))).toBe('BAD_STATE');
  });

  it('closes the door once the fight starts, except to those already in', () => {
    const { raid } = fight(2);
    expect(() => raid.join(person(9), 's9', 40)).toThrow('That raid already started.');
    raid.disconnect(id(2));
    expect(raid.join(person(2), 's2b', 40).connected).toBe(true);
  });
});

describe('the fight', () => {
  it('counts words as damage, four state messages a second at most', () => {
    const { raid, states, last } = fight(1);
    const before = states().length;
    for (let i = 0; i < 20; i++) raid.word(id(1), 5);
    expect(states()).toHaveLength(before);
    wait(250);
    expect(states()).toHaveLength(before + 1);
    expect(last()).toMatchObject({ hp: 300, maxHp: 400 });
    expect(last().players[0]!.damage).toBe(100);
    wait(1000);
    expect(states()).toHaveLength(before + 1);
  });

  it('moves through the phases and is won', () => {
    const { raid, ends, last } = fight(1);
    for (let i = 0; i < 7; i++) raid.word(id(1), 20);
    expect(last().phase).toBe(2);
    for (let i = 0; i < 13; i++) raid.word(id(1), 20);
    expect(last()).toMatchObject({ status: 'WON', hp: 0, phase: 3, tasks: [] });
    expect(ends).toHaveLength(1);
    expect(ends[0]).toMatchObject({ won: true, teamDowned: false });
    expect(ends[0]!.players[0]!.damage).toBe(400);
    raid.word(id(1), 5);
    wait(600_000);
    expect(ends).toHaveLength(1);
  });

  it('is lost when the time runs out', () => {
    const { raid, ends } = fight(2);
    wait(359_750);
    expect(raid.status).toBe('FIGHT');
    wait(250);
    expect(raid.status).toBe('LOST');
    expect(ends[0]).toMatchObject({ won: false, durationMs: 360_000 });
  });

  it('attacks on schedule, one attack at a time', () => {
    const { raid } = table(3);
    raid.start(id(1));
    wait(RAID_ATTACK_EVERY_MS[0] - 250);
    expect(raid.tasks).toEqual([]);
    wait(250);
    expect(raid.tasks).toHaveLength(1);
    const [shield] = raid.tasks;
    expect(shield!.kind).toBe('SHIELD');
    expect(shield!.endsAt! - raid.now()).toBe(6000 + 400 * shield!.word.length);
    raid.task(shield!.assignee!, shield!.id);
    wait(RAID_ATTACK_EVERY_MS[0] - 250);
    expect(raid.tasks).toEqual([]);
    wait(500);
    expect(raid.tasks).toHaveLength(1);
  });

  it('only offers the attacks of its phase', () => {
    expect(possibleAttacks(1, 3)).toEqual(['SHIELD']);
    expect(possibleAttacks(2, 3)).toEqual(['SHIELD', 'STEAM', 'GRAB']);
    expect(possibleAttacks(3, 3)).toEqual(['SHIELD', 'STEAM', 'GRAB', 'FEAST']);
    expect(possibleAttacks(3, 1)).toEqual(['SHIELD', 'STEAM', 'FEAST']);
    expect(possibleAttacks(3, 0)).toEqual([]);
  });

  it('shield: blocked in time, or a heart lost', () => {
    const { raid } = fight(2);
    startAttack(raid, 'SHIELD');
    const first = raid.tasks[0]!;
    const other = first.assignee === id(1) ? id(2) : id(1);
    expect(err(() => raid.task(other, first.id))).toBe('BAD_STATE');
    raid.task(first.assignee!, first.id);
    expect(err(() => raid.task(first.assignee!, first.id))).toBe('BAD_STATE');
    expect(raid.seats.map((s) => s.hearts)).toEqual([3, 3]);
    startAttack(raid, 'SHIELD');
    const missed = raid.tasks[0]!;
    wait(missed.endsAt! - raid.now() + 250);
    expect(raid.seat(missed.assignee!)!.hearts).toBe(2);
    expect(raid.tasks).toEqual([]);
  });

  it('tells everyone two seconds before it attacks', () => {
    const t = table(2);
    t.raid.start(id(1));
    wait(RAID_ATTACK_EVERY_MS[0] - 2250);
    expect(t.raid.windingUp).toBe(false);
    wait(250);
    expect(t.last().windingUp).toBe(true);
    expect(t.raid.attacking).toBe(false);
    wait(2000);
    expect(t.raid.attacking).toBe(true);
    expect(t.last().windingUp).toBe(false);
  });

  it('steam: fogs everyone for six seconds', () => {
    const { raid, last } = fight(2);
    startAttack(raid, 'STEAM');
    raid.broadcast();
    expect(last().steamUntil).toBe(raid.now() + 6000);
    wait(6000);
    expect(last().steamUntil).toBeNull();
    expect(raid.attacking).toBe(false);
  });

  it('grab: a teammate saves you, or you lose a heart', () => {
    const { raid, last } = fight(2);
    startAttack(raid, 'GRAB');
    const rescue = raid.tasks[0]!;
    const held = rescue.target;
    const friend = held === id(1) ? id(2) : id(1);
    expect(raid.seat(held)!.grabbed).toBe(true);
    raid.broadcast();
    expect(last().players.find((p) => p.playerId === held)!.frozen).toBe(true);
    raid.word(held, 5);
    expect(raid.hp).toBe(raid.maxHp);
    expect(err(() => raid.task(held, rescue.id))).toBe('BAD_STATE');
    raid.task(friend, rescue.id);
    expect(raid.seat(held)!.grabbed).toBe(false);
    expect(raid.seat(friend)!.saves).toBe(1);

    startAttack(raid, 'GRAB');
    const target = raid.tasks[0]!.target;
    wait(10_000);
    expect(raid.seat(target)).toMatchObject({ hearts: 2, grabbed: false });
  });

  it('feast: all words typed, or everyone loses a heart', () => {
    const { raid } = fight(3);
    startAttack(raid, 'FEAST');
    expect(raid.tasks).toHaveLength(6);
    expect(new Set(raid.tasks.map((t) => t.word)).size).toBe(6);
    for (const t of [...raid.tasks]) raid.task(t.assignee!, t.id);
    wait(12_000);
    expect(raid.seats.map((s) => s.hearts)).toEqual([3, 3, 3]);
    expect(raid.attacking).toBe(false);

    startAttack(raid, 'FEAST');
    for (const t of raid.tasks.slice(0, 5)) raid.task(t.assignee!, t.id);
    wait(12_000);
    expect(raid.seats.map((s) => s.hearts)).toEqual([2, 2, 2]);
    expect(raid.tasks).toEqual([]);
  });

  it('downs a player at no hearts, and teammates revive them', () => {
    const { raid } = fight(2);
    seat(raid, 2).hearts = 1;
    startAttack(raid, 'FEAST');
    for (const t of raid.tasks.filter((x) => x.assignee === id(1))) raid.task(id(1), t.id);
    wait(12_000);
    expect(seat(raid, 2)).toMatchObject({ downed: true, hearts: 0 });
    expect(raid.teamDowned).toBe(true);
    const [a, b] = tasks(raid, 'REVIVE');
    expect(a).toMatchObject({ assignee: null, target: id(2), endsAt: null });
    raid.word(id(2), 5);
    expect(raid.hp).toBe(raid.maxHp);
    expect(err(() => raid.task(id(2), a!.id))).toBe('BAD_STATE');
    raid.task(id(1), a!.id);
    expect(seat(raid, 2).downed).toBe(true);
    raid.task(id(1), b!.id);
    expect(seat(raid, 2)).toMatchObject({ downed: false, hearts: 1, everDowned: true });
    expect(seat(raid, 1).revives).toBe(1);
    // a revive does not hold up the next attack
    expect(raid.attacking).toBe(false);
  });

  it('is lost when everyone is down', () => {
    const { raid, ends } = fight(2);
    for (const s of raid.seats) s.hearts = 1;
    startAttack(raid, 'FEAST');
    wait(12_000);
    expect(raid.status).toBe('LOST');
    expect(ends[0]).toMatchObject({ won: false, teamDowned: true });
  });

  it('freezes a disconnected player, then removes them and their tasks', () => {
    const { raid, ends } = fight(2);
    startAttack(raid, 'FEAST');
    raid.disconnect(id(2));
    raid.word(id(2), 5);
    expect(raid.hp).toBe(raid.maxHp);
    expect(raid.snapshot(id(1)).players[1]).toMatchObject({ frozen: true, connected: false });
    for (const t of raid.tasks.filter((x) => x.assignee === id(1))) raid.task(id(1), t.id);
    raid.nextAttackAt = Number.MAX_SAFE_INTEGER;
    wait(11_000);
    raid.tasks = [];
    wait(19_000);
    expect(raid.seats.map((s) => s.playerId)).toEqual([id(1)]);
    raid.remove(id(1));
    expect(raid.status).toBe('LOST');
    expect(ends).toEqual([]); // nobody left to give a result to
  });

  it('goes back to the lobby on the host’s say, fresh', () => {
    const { raid } = fight(3);
    for (let i = 0; i < 60; i++) raid.word(id(1), 20);
    raid.disconnect(id(3));
    const old = raid.raidId;
    expect(err(() => raid.rematch(id(2)))).toBe('NOT_HOST');
    raid.rematch(id(1));
    expect(raid.status).toBe('LOBBY');
    expect(raid.raidId).not.toBe(old);
    expect(raid.seats.map((s) => [s.hearts, s.damage])).toEqual([
      [3, 0],
      [3, 0],
    ]);
  });
});

describe('RaidManager', () => {
  const manager = () => {
    const sent: Sent[] = [];
    const m = new RaidManager({
      emitter: { toSocket: (socket, event, payload) => sent.push({ socket, event, payload }) },
    });
    return { m, sent };
  };

  it('keeps each socket and player at one table', () => {
    const { m } = manager();
    const a = m.create(person(1)).code;
    const b = m.create(person(1)).code;
    expect(a).not.toBe(b);
    m.join(person(1), 's1', a.toLowerCase());
    m.join(person(2), 's2', a);
    m.join(person(2), 's2', b);
    expect(m.byCode.get(a)!.seats).toHaveLength(1);
    expect(m.byCode.get(b)!.seats).toHaveLength(1);
    expect(err(() => m.join(person(3), 's3', 'ZZZZZZ'))).toBe('ROOM_NOT_FOUND');
    expect(err(() => m.start('s9'))).toBe('NOT_IN_RACE');
  });

  it('keeps your seat when another table refuses you', () => {
    const { m } = manager();
    const mine = m.create(person(1)).code;
    m.join(person(1), 's1', mine);
    const busy = m.create(person(2)).code;
    m.join(person(2), 's2', busy);
    m.start('s2');
    expect(err(() => m.join(person(1), 's1', busy))).toBe('ROOM_CLOSED');
    expect(m.seatOf('s1')!.raid.code).toBe(mine);
    expect(m.byCode.get(mine)!.seats).toHaveLength(1);
  });

  it('moves a seat to the newest tab', () => {
    const { m, sent } = manager();
    const { code } = m.create(person(1));
    m.join(person(1), 'old', code);
    m.join(person(1), 'new', code);
    expect(sent).toContainEqual({
      socket: 'old',
      event: 'raid:error',
      payload: { code: 'REPLACED', message: 'This raid continued in another tab.' },
    });
    m.disconnect('old');
    expect(m.byCode.get(code)!.seats[0]).toMatchObject({ socketId: 'new', connected: true });
  });

  it('drops an empty raid after half an hour, a finished empty one at once', () => {
    const { m } = manager();
    const idle = m.create(person(1)).code;
    wait(30 * 60_000);
    expect(m.byCode.has(idle)).toBe(false);

    const { code } = m.create(person(2));
    m.join(person(2), 's2', code);
    m.start('s2');
    const raid = m.byCode.get(code)!;
    m.word('s2', 'wrong-round', 20);
    expect(raid.hp).toBe(raid.maxHp);
    for (let i = 0; i < 20; i++) m.word('s2', raid.raidId, 20);
    expect(raid.status).toBe('WON');
    expect(m.byCode.has(code)).toBe(true);
    m.disconnect('s2');
    expect(m.byCode.has(code)).toBe(false);
  });

  it('removes a raid everyone walked out of', async () => {
    const { m } = manager();
    const { code } = m.create(person(1));
    m.join(person(1), 's1', code);
    m.leave('s1');
    await Promise.resolve();
    wait(30 * 60_000);
    expect(m.byCode.size).toBe(0);
  });
});

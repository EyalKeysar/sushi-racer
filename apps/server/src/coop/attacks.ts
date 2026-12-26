import {
  BOSS_WARNING_MS,
  RAID_ATTACK_EVERY_MS,
  RAID_FEAST_MS,
  RAID_FEAST_WORDS,
  RAID_GRAB_MS,
  RAID_REVIVE_WORDS,
  RAID_SHIELD_BASE_MS,
  RAID_SHIELD_PER_LETTER_MS,
  RAID_STEAM_MS,
  RAID_TASK_LETTERS,
  WORDS,
  type RaidAttack,
  type RaidTask,
} from '@sushi/shared';
import { GameError } from '../race/errors';
import type { Raid } from './Raid';
import type { Seat } from './types';

/** The chef's attacks, the tasks they set, and what happens to those who miss them. */

export const standing = (s: Seat) => s.connected && !s.downed && !s.grabbed;

const [MIN_LETTERS, MAX_LETTERS] = RAID_TASK_LETTERS;
const TASK_WORDS = WORDS.filter((w) => w.length >= MIN_LETTERS && w.length <= MAX_LETTERS);

function addTask(raid: Raid, task: Omit<RaidTask, 'id' | 'word'>): RaidTask {
  const used = new Set(raid.tasks.map((t) => t.word));
  let word = raid.rng.pick(TASK_WORDS);
  while (used.has(word)) word = raid.rng.pick(TASK_WORDS);
  const added = { ...task, word, id: `t${++raid.taskCount}` };
  raid.tasks.push(added);
  return added;
}

const ATTACKS: Record<RaidAttack, { fromPhase: number; run: (raid: Raid, up: Seat[]) => void }> = {
  SHIELD: {
    fromPhase: 1,
    run(raid, up) {
      const target = raid.rng.pick(up).playerId;
      const task = addTask(raid, { kind: 'SHIELD', assignee: target, target, endsAt: null });
      task.endsAt = raid.now() + RAID_SHIELD_BASE_MS + RAID_SHIELD_PER_LETTER_MS * task.word.length;
    },
  },
  STEAM: {
    fromPhase: 2,
    run(raid) {
      raid.steamUntil = raid.now() + RAID_STEAM_MS;
    },
  },
  GRAB: {
    fromPhase: 2,
    run(raid, up) {
      const held = raid.rng.pick(up);
      held.grabbed = true;
      const endsAt = raid.now() + RAID_GRAB_MS;
      addTask(raid, { kind: 'RESCUE', assignee: null, target: held.playerId, endsAt });
    },
  },
  FEAST: {
    fromPhase: 3,
    run(raid, up) {
      const endsAt = raid.now() + RAID_FEAST_MS;
      for (const { playerId } of up) {
        for (let i = 0; i < RAID_FEAST_WORDS; i++) {
          addTask(raid, { kind: 'FEAST', assignee: playerId, target: playerId, endsAt });
        }
      }
    },
  },
};

/** The attacks that could happen now. A grab needs somebody left to do the rescuing. */
export function possibleAttacks(phase: number, standingCount: number): RaidAttack[] {
  if (standingCount === 0) return [];
  return (Object.keys(ATTACKS) as RaidAttack[]).filter(
    (kind) => phase >= ATTACKS[kind].fromPhase && (kind !== 'GRAB' || standingCount >= 2),
  );
}

export function startAttack(raid: Raid, kind?: RaidAttack): boolean {
  const up = raid.seats.filter(standing);
  const choices = possibleAttacks(raid.phase, up.length);
  const chosen = kind ?? (choices.length ? raid.rng.pick(choices) : undefined);
  if (!chosen || up.length === 0) return false;
  ATTACKS[chosen].run(raid, up);
  raid.attacking = true;
  return true;
}

const attackLive = (raid: Raid) =>
  raid.steamUntil !== null || raid.tasks.some((t) => t.kind !== 'REVIVE');

/** Once an attack is over, the next one is a full interval away. */
export function settleAttack(raid: Raid) {
  if (!raid.attacking || attackLive(raid)) return;
  raid.attacking = false;
  raid.nextAttackAt = raid.now() + (RAID_ATTACK_EVERY_MS[raid.phase - 1] ?? 0);
}

/** Notes whether the chef is about to attack. Returns whether that changed. */
export function updateWindup(raid: Raid): boolean {
  const windingUp = !raid.attacking && raid.nextAttackAt - raid.now() <= BOSS_WARNING_MS;
  if (windingUp === raid.windingUp) return false;
  raid.windingUp = windingUp;
  return true;
}

/** Drops every task that is about this player or that only they could do. */
export function clearTasksOf(raid: Raid, playerId: string) {
  raid.tasks = raid.tasks.filter((t) => t.assignee !== playerId && t.target !== playerId);
}

/** Takes a heart. At none the player is down, and teammates get their revive words. */
export function hurt(raid: Raid, seat: Seat) {
  if (seat.downed) return;
  seat.hearts -= 1;
  if (seat.hearts > 0) return;
  seat.downed = true;
  seat.everDowned = true;
  seat.grabbed = false;
  raid.teamDowned = true;
  clearTasksOf(raid, seat.playerId);
  for (let i = 0; i < RAID_REVIVE_WORDS; i++) {
    addTask(raid, { kind: 'REVIVE', assignee: null, target: seat.playerId, endsAt: null });
  }
}

/** A task's word was typed. */
export function completeTask(raid: Raid, actor: Seat, taskId: string) {
  const task = raid.tasks.find((t) => t.id === taskId);
  if (!task) throw new GameError('BAD_STATE', 'That task is gone.');
  const allowed =
    standing(actor) &&
    (task.assignee === null ? task.target !== actor.playerId : task.assignee === actor.playerId);
  if (!allowed) throw new GameError('BAD_STATE', 'That task is not yours.');
  raid.tasks = raid.tasks.filter((t) => t !== task);
  const target = raid.seat(task.target);
  if (task.kind === 'RESCUE' && target) {
    target.grabbed = false;
    actor.saves += 1;
  }
  const lastRevive =
    task.kind === 'REVIVE' &&
    !raid.tasks.some((t) => t.kind === 'REVIVE' && t.target === task.target);
  if (lastRevive && target) {
    target.downed = false;
    target.hearts = 1;
    actor.revives += 1;
  }
}

/** Deals with tasks whose time ran out. Returns whether anything happened. */
export function expireTasks(raid: Raid): boolean {
  const now = raid.now();
  const late = raid.tasks.filter((t) => t.endsAt !== null && t.endsAt <= now);
  if (late.length === 0) return false;
  raid.tasks = raid.tasks.filter((t) => !late.includes(t));
  // the whole table pays for an unfinished feast, once
  if (late.some((t) => t.kind === 'FEAST')) {
    for (const seat of raid.seats.filter(standing)) hurt(raid, seat);
  }
  for (const task of late) {
    const target = raid.seat(task.target);
    if (!target || task.kind === 'FEAST') continue;
    if (task.kind === 'RESCUE') target.grabbed = false;
    hurt(raid, target);
  }
  return true;
}

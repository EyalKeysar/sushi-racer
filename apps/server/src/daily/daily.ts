import { Prisma, type PrismaClient } from '@prisma/client';
import {
  accuracy,
  DEFAULT_SUSHI,
  isSushiKind,
  LEADERBOARD_SIZE,
  localDay,
  nextMidnight,
  pickDaily,
  previousDay,
  round2,
  streak,
  wpm,
  type DailyBoardDTO,
  type DailyBoardRow,
  type DailyFinishDTO,
  type DailyStartDTO,
  type DailyStatusDTO,
  type Identity,
} from '@sushi/shared';
import { identityKey } from '../auth/identity';
import type { Deps } from '../deps';
import { HttpError } from '../http/errors';
import { toDTO } from '../passages/passageService';

/** The Daily Special: one shared passage per day and one attempt per player. */

export interface TypedRun {
  durationMs: number;
  totalKeystrokes: number;
  correctKeystrokes: number;
}

const isDuplicate = (err: unknown) =>
  err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002';

type DailyDeps = Pick<Deps, 'prisma' | 'passages'>;

/** The day's passage, chosen by the first request of the day. */
async function specialOf({ prisma, passages }: DailyDeps, date: string) {
  const find = () =>
    prisma.dailySpecial.findUnique({ where: { date }, include: { passage: true } });
  const existing = await find();
  if (existing) return existing;
  const passageId = pickDaily(
    date,
    passages.prose().map((p) => p.id),
  );
  try {
    await prisma.dailySpecial.create({ data: { date, passageId } });
  } catch (err) {
    if (!isDuplicate(err)) throw err; // another request chose it first
  }
  const chosen = await find();
  if (!chosen) throw new Error(`No Daily Special for ${date}`);
  return chosen;
}

async function streakOf(prisma: PrismaClient, key: string, today: string) {
  const done = await prisma.dailyAttempt.findMany({
    where: { identityKey: key, finishedAt: { not: null } },
    select: { date: true },
  });
  return streak(
    done.map((a) => a.date),
    today,
  );
}

/** 1 + the number of accounts that beat this attempt (faster, or equally fast and earlier). */
async function rankOf(prisma: PrismaClient, date: string, speed: number, finishedAt: Date) {
  const ahead = await prisma.dailyAttempt.count({
    where: {
      date,
      userId: { not: null },
      finishedAt: { not: null },
      OR: [{ wpm: { gt: speed } }, { wpm: speed, finishedAt: { lt: finishedAt } }],
    },
  });
  return ahead + 1;
}

export async function dailyStatus(
  prisma: PrismaClient,
  identity: Identity,
  now = new Date(),
): Promise<DailyStatusDTO> {
  const date = localDay(now);
  const key = identityKey(identity);
  const attempt = await prisma.dailyAttempt.findUnique({
    where: { date_identityKey: { date, identityKey: key } },
  });
  let status: DailyStatusDTO['status'] = attempt ? 'started' : 'none';
  let result: DailyStatusDTO['result'] = null;
  if (attempt?.finishedAt && attempt.wpm !== null) {
    status = 'finished';
    result = {
      wpm: attempt.wpm,
      accuracy: attempt.accuracy ?? 0,
      durationMs: attempt.durationMs ?? 0,
      rank: await rankOf(prisma, date, attempt.wpm, attempt.finishedAt),
    };
  }
  return {
    date,
    status,
    result,
    streak: await streakOf(prisma, key, date),
    resetsAt: nextMidnight(now),
  };
}

export async function startDaily(
  deps: DailyDeps,
  identity: Identity,
  now = new Date(),
): Promise<DailyStartDTO> {
  const { prisma } = deps;
  const date = localDay(now);
  const special = await specialOf(deps, date);
  try {
    await prisma.dailyAttempt.create({
      data: {
        date,
        identityKey: identityKey(identity),
        userId: identity.kind === 'user' ? identity.id : null,
        startedAt: now,
      },
    });
  } catch (err) {
    if (!isDuplicate(err)) throw err;
    throw new HttpError(409, 'ALREADY_PLAYED', "You already played today's special.");
  }
  return { date, passage: toDTO(special.passage) };
}

/** Finishes the newest open attempt from today, or from yesterday if it ran past midnight. */
export async function finishDaily(
  deps: DailyDeps,
  identity: Identity,
  run: TypedRun,
  now = new Date(),
): Promise<DailyFinishDTO> {
  const { prisma } = deps;
  const today = localDay(now);
  const key = identityKey(identity);
  const noAttempt = new HttpError(409, 'BAD_STATE', 'There is no daily run to finish.');
  const open = await prisma.dailyAttempt.findFirst({
    where: { identityKey: key, finishedAt: null, date: { in: [today, previousDay(today)] } },
    orderBy: { date: 'desc' },
  });
  if (!open) throw noAttempt;
  const { passage } = await specialOf(deps, open.date);
  const result = {
    wpm: round2(wpm(passage.charCount, run.durationMs)),
    accuracy: round2(accuracy(run.correctKeystrokes, run.totalKeystrokes)),
    durationMs: run.durationMs,
  };
  // only one finish counts, even if two arrive together
  const saved = await prisma.dailyAttempt.updateMany({
    where: { id: open.id, finishedAt: null },
    data: { ...result, finishedAt: now },
  });
  if (saved.count === 0) throw noAttempt;
  return {
    result,
    rank: await rankOf(prisma, open.date, result.wpm, now),
    streak: await streakOf(prisma, key, today),
    unlocked: [],
  };
}

/** A day's results, accounts only, fastest first. */
export async function dailyBoard(
  prisma: PrismaClient,
  day: 'today' | 'yesterday',
  viewerUserId: string | null,
  now = new Date(),
): Promise<DailyBoardDTO> {
  const date = day === 'today' ? localDay(now) : previousDay(localDay(now));
  const attempts = await prisma.dailyAttempt.findMany({
    where: { date, userId: { not: null }, finishedAt: { not: null } },
    orderBy: [{ wpm: 'desc' }, { finishedAt: 'asc' }],
  });
  const users = await prisma.user.findMany({
    where: { id: { in: attempts.flatMap((a) => (a.userId ? [a.userId] : [])) } },
    select: { id: true, username: true, sushi: true },
  });
  const byId = new Map(users.map((u) => [u.id, u]));
  const ranked = attempts
    .flatMap((a) => {
      const user = a.userId ? byId.get(a.userId) : undefined;
      return user ? [{ user, a }] : [];
    })
    .map(({ user, a }, i) => {
      const row: DailyBoardRow = {
        rank: i + 1,
        username: user.username,
        sushi: isSushiKind(user.sushi) ? user.sushi : DEFAULT_SUSHI,
        wpm: a.wpm ?? 0,
        accuracy: a.accuracy ?? 0,
      };
      return { userId: user.id, row };
    });
  return {
    date,
    rows: ranked.slice(0, LEADERBOARD_SIZE).map((e) => e.row),
    you: ranked.find((e) => e.userId === viewerUserId)?.row ?? null,
  };
}

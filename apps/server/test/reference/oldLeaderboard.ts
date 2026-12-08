import type { PrismaClient } from '@prisma/client';
import {
  AVG_BOARD_MIN_RACES,
  type CodeLanguage,
  DEFAULT_SUSHI,
  isSushiKind,
  LEADERBOARD_SIZE,
  round2,
  type LeaderboardRow,
} from '@sushi/shared';

export type Board = 'best' | 'avg';
export type Period = 'all' | 'week';

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const CACHE_MS = 30 * 1000;

interface Ranked extends LeaderboardRow {
  userId: string;
}

const cache = new Map<string, { at: number; rows: Ranked[] }>();

export function clearLeaderboardCache() {
  cache.clear();
}

interface Result {
  userId: string | null;
  wpm: number;
  accuracy: number | null;
}

const mean = (values: number[]) =>
  values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;

/** One user's score from their results (newest first), or null if they don't qualify. */
function score(board: Board, results: Result[]) {
  if (board === 'best') {
    const best = results.reduce((a, b) => (b.wpm > a.wpm ? b : a));
    return { wpm: best.wpm, accuracy: best.accuracy };
  }
  if (results.length < AVG_BOARD_MIN_RACES) return null;
  const newest = results.slice(0, AVG_BOARD_MIN_RACES);
  return {
    wpm: mean(newest.map((r) => r.wpm)) ?? 0,
    accuracy: mean(newest.flatMap((r) => (r.accuracy === null ? [] : [r.accuracy]))),
  };
}

async function compute(
  prisma: PrismaClient,
  board: Board,
  period: Period,
  now: number,
  language: CodeLanguage | undefined,
): Promise<Ranked[]> {
  const results = await prisma.raceResult.findMany({
    where: {
      userId: { not: null },
      isBot: false,
      finished: true,
      // a code board takes that language's results; the main board takes ranked ones
      ...(language ? { textKind: 'code', language } : { ranked: true }),
      mode: { in: ['PUBLIC', 'PRIVATE'] },
      ...(period === 'week' ? { createdAt: { gte: new Date(now - WEEK_MS) } } : {}),
    },
    orderBy: { createdAt: 'desc' },
    select: { userId: true, wpm: true, accuracy: true },
  });
  const byUser = new Map<string, Result[]>();
  for (const r of results) {
    if (!r.userId) continue;
    const list = byUser.get(r.userId);
    if (list) list.push(r);
    else byUser.set(r.userId, [r]);
  }
  // filtered by relation, not by id list, so the query stays small with many users
  const users = await prisma.user.findMany({
    where: { results: { some: {} } },
    select: { id: true, username: true, sushi: true },
  });

  return users
    .flatMap((u) => {
      const own = byUser.get(u.id);
      const s = own && score(board, own);
      if (!own || !s) return [];
      return [
        {
          userId: u.id,
          rank: 0,
          username: u.username,
          sushi: isSushiKind(u.sushi) ? u.sushi : DEFAULT_SUSHI,
          wpm: round2(s.wpm),
          accuracy: s.accuracy === null ? null : round2(s.accuracy),
          races: own.length,
        },
      ];
    })
    .sort((a, b) => b.wpm - a.wpm || a.username.localeCompare(b.username))
    .map((row, i) => ({ ...row, rank: i + 1 }));
}

const publicRow = ({ userId: _userId, ...row }: Ranked): LeaderboardRow => row;

/** ARCH A10 – top 50 plus the viewer's own row (when logged in and ranked). */
export async function getLeaderboard(
  prisma: PrismaClient,
  board: Board,
  period: Period,
  viewerUserId: string | null,
  now = Date.now(),
  language?: CodeLanguage,
): Promise<{ rows: LeaderboardRow[]; you: LeaderboardRow | null }> {
  const key = `${board}:${period}:${language ?? 'prose'}`;
  let entry = cache.get(key);
  if (!entry || now - entry.at >= CACHE_MS) {
    entry = { at: now, rows: await compute(prisma, board, period, now, language) };
    cache.set(key, entry);
  }
  const you = viewerUserId ? entry.rows.find((r) => r.userId === viewerUserId) : undefined;
  return {
    rows: entry.rows.slice(0, LEADERBOARD_SIZE).map(publicRow),
    you: you ? publicRow(you) : null,
  };
}

import { Prisma, type PrismaClient } from '@prisma/client';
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

/** One user's score as SQLite returns it (counts may come back as BigInt). */
interface ScoreRow {
  userId: string;
  username: string;
  sushi: string;
  wpm: number;
  accuracy: number | null;
  races: bigint | number;
}

/**
 * The best board takes each user's fastest result (newest on a tie) with its accuracy; the
 * average board takes the mean of each user's newest AVG_BOARD_MIN_RACES and needs that many.
 * Both run in SQLite, so only one row per user leaves the database.
 */
function scoreQuery(board: Board, period: Period, now: number, language: CodeLanguage | undefined) {
  // a code board takes that language's results; the main board takes ranked ones
  const kind = language
    ? Prisma.sql`AND textKind = 'code' AND language = ${language}`
    : Prisma.sql`AND ranked = 1`;
  // DateTime is stored as milliseconds
  const since = period === 'week' ? Prisma.sql`AND createdAt >= ${now - WEEK_MS}` : Prisma.empty;
  const order =
    board === 'best'
      ? Prisma.sql`wpm DESC, createdAt DESC, id DESC`
      : Prisma.sql`createdAt DESC, id DESC`;
  const picked = Prisma.sql`
    WITH r AS (
      SELECT userId, wpm, accuracy,
        ROW_NUMBER() OVER (PARTITION BY userId ORDER BY ${order}) AS pick,
        COUNT(*) OVER (PARTITION BY userId) AS races
      FROM RaceResult
      WHERE userId IS NOT NULL AND isBot = 0 AND finished = 1
        AND mode IN ('PUBLIC', 'PRIVATE') ${kind} ${since}
    )`;
  if (board === 'best') {
    return Prisma.sql`${picked}
      SELECT r.userId, u.username, u.sushi, r.wpm, r.accuracy, r.races
      FROM r JOIN "User" u ON u.id = r.userId
      WHERE r.pick = 1`;
  }
  return Prisma.sql`${picked}
    SELECT r.userId, u.username, u.sushi, AVG(r.wpm) AS wpm, AVG(r.accuracy) AS accuracy,
      MAX(r.races) AS races
    FROM r JOIN "User" u ON u.id = r.userId
    WHERE r.pick <= ${AVG_BOARD_MIN_RACES} AND r.races >= ${AVG_BOARD_MIN_RACES}
    GROUP BY r.userId, u.username, u.sushi`;
}

async function compute(
  prisma: PrismaClient,
  board: Board,
  period: Period,
  now: number,
  language: CodeLanguage | undefined,
): Promise<Ranked[]> {
  const scores = await prisma.$queryRaw<ScoreRow[]>(scoreQuery(board, period, now, language));
  return scores
    .map((s) => ({
      userId: s.userId,
      rank: 0,
      username: s.username,
      sushi: isSushiKind(s.sushi) ? s.sushi : DEFAULT_SUSHI,
      wpm: round2(s.wpm),
      accuracy: s.accuracy === null ? null : round2(s.accuracy),
      races: Number(s.races),
    }))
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

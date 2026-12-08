import type { PrismaClient } from '@prisma/client';
import {
  DEFAULT_SUSHI,
  isSushiKind,
  PROFILE_CHART_POINTS,
  PROFILE_RECENT_ROWS,
  round2,
  type ProfileDTO,
  type RaceMode,
} from '@sushi/shared';

const LAST_N = 10;

const average = (values: number[]) =>
  values.length === 0 ? null : round2(values.reduce((a, b) => a + b, 0) / values.length);

/** SQLite may return sums and counts as BigInt, and averages of no rows as null. */
const num = (value: bigint | number | null) => (value === null ? null : Number(value));
const rounded = (value: bigint | number | null) => {
  const n = num(value);
  return n === null ? null : round2(n);
};

interface Totals {
  races: bigint | number | null;
  wins: bigint | number | null;
  practice: bigint | number | null;
  avgAll: number | null;
  avgAccuracy: number | null;
  best: number | null;
}

/**
 * Counts and averages over all of a user's results, computed in SQLite. Speeds use ranked
 * finished results only; the counts take everything.
 */
function totals(prisma: PrismaClient, userId: string) {
  return prisma.$queryRaw<Totals[]>`
    SELECT
      SUM(CASE WHEN r.finished = 1 AND r.mode IN ('PUBLIC', 'PRIVATE') THEN 1 ELSE 0 END) AS races,
      SUM(CASE WHEN r.finished = 1 AND r.place = 1 AND race.racerCount >= 2 THEN 1 ELSE 0 END)
        AS wins,
      SUM(CASE WHEN r.mode = 'PRACTICE' THEN 1 ELSE 0 END) AS practice,
      AVG(CASE WHEN r.finished = 1 AND r.ranked = 1 THEN r.wpm END) AS avgAll,
      AVG(CASE WHEN r.finished = 1 AND r.ranked = 1 THEN r.accuracy END) AS avgAccuracy,
      MAX(CASE WHEN r.finished = 1 AND r.ranked = 1 AND r.mode IN ('PUBLIC', 'PRIVATE')
        THEN r.wpm END) AS best
    FROM RaceResult r JOIN Race race ON race.id = r.raceId
    WHERE r.userId = ${userId} AND r.isBot = 0`;
}

/** ARCH A9 – public stats for a registered user, or null if there is no such user. */
export async function getProfile(
  prisma: PrismaClient,
  username: string,
): Promise<ProfileDTO | null> {
  const user = await prisma.user.findUnique({ where: { usernameLower: username.toLowerCase() } });
  if (!user) return null;
  const newestFirst = [{ createdAt: 'desc' as const }, { id: 'desc' as const }];
  const [[sum], chart, recent] = await Promise.all([
    totals(prisma, user.id),
    prisma.raceResult.findMany({
      where: { userId: user.id, isBot: false, finished: true, ranked: true },
      orderBy: newestFirst,
      take: Math.max(PROFILE_CHART_POINTS, LAST_N),
      select: { wpm: true, mode: true, createdAt: true },
    }),
    prisma.raceResult.findMany({
      where: { userId: user.id, isBot: false },
      orderBy: newestFirst,
      take: PROFILE_RECENT_ROWS,
      include: { race: { select: { racerCount: true, passage: { select: { title: true } } } } },
    }),
  ]);

  return {
    username: user.username,
    sushi: isSushiKind(user.sushi) ? user.sushi : DEFAULT_SUSHI,
    joinedAt: user.createdAt.toISOString(),
    races: num(sum?.races ?? 0) ?? 0,
    wins: num(sum?.wins ?? 0) ?? 0,
    practiceRaces: num(sum?.practice ?? 0) ?? 0,
    avgWpmAll: rounded(sum?.avgAll ?? null),
    avgWpmLast10: average(chart.slice(0, LAST_N).map((r) => r.wpm)),
    bestWpm: rounded(sum?.best ?? null),
    avgAccuracy: rounded(sum?.avgAccuracy ?? null),
    chart: chart
      .slice(0, PROFILE_CHART_POINTS)
      .reverse()
      .map((r) => ({
        wpm: round2(r.wpm),
        mode: r.mode as RaceMode,
        createdAt: r.createdAt.toISOString(),
      })),
    recent: recent.map((r) => ({
      raceId: r.raceId,
      createdAt: r.createdAt.toISOString(),
      mode: r.mode as RaceMode,
      place: r.place,
      racerCount: r.race.racerCount,
      wpm: round2(r.wpm),
      accuracy: r.accuracy === null ? null : round2(r.accuracy),
      finished: r.finished,
      passageTitle: r.race.passage.title,
    })),
  };
}

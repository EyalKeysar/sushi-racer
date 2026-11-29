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

const average = (values: number[]) =>
  values.length === 0 ? null : round2(values.reduce((a, b) => a + b, 0) / values.length);

/** ARCH A9 – public stats for a registered user, or null if there is no such user. */
export async function getProfile(
  prisma: PrismaClient,
  username: string,
): Promise<ProfileDTO | null> {
  const user = await prisma.user.findUnique({ where: { usernameLower: username.toLowerCase() } });
  if (!user) return null;
  const results = await prisma.raceResult.findMany({
    where: { userId: user.id, isBot: false },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    include: { race: { select: { racerCount: true, passage: { select: { title: true } } } } },
  });

  const finished = results.filter((r) => r.finished);
  const competitive = finished.filter((r) => r.mode === 'PUBLIC' || r.mode === 'PRIVATE');
  // speeds use ranked results only; the counts and the recent list show everything
  const ranked = finished.filter((r) => r.ranked);
  const rankedBest = competitive.filter((r) => r.ranked).map((r) => r.wpm);

  return {
    username: user.username,
    sushi: isSushiKind(user.sushi) ? user.sushi : DEFAULT_SUSHI,
    joinedAt: user.createdAt.toISOString(),
    races: competitive.length,
    wins: finished.filter((r) => r.place === 1 && r.race.racerCount >= 2).length,
    practiceRaces: results.filter((r) => r.mode === 'PRACTICE').length,
    avgWpmAll: average(ranked.map((r) => r.wpm)),
    avgWpmLast10: average(ranked.slice(0, 10).map((r) => r.wpm)),
    bestWpm: rankedBest.length ? round2(Math.max(...rankedBest)) : null,
    avgAccuracy: average(ranked.flatMap((r) => (r.accuracy === null ? [] : [r.accuracy]))),
    chart: ranked
      .slice(0, PROFILE_CHART_POINTS)
      .reverse()
      .map((r) => ({
        wpm: round2(r.wpm),
        mode: r.mode as RaceMode,
        createdAt: r.createdAt.toISOString(),
      })),
    recent: results.slice(0, PROFILE_RECENT_ROWS).map((r) => ({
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

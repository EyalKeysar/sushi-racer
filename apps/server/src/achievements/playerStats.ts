import type { PrismaClient } from '@prisma/client';
import {
  decodeRules,
  FLAWLESS_MIN_WAVE,
  longestStreak,
  NO_STATS,
  SPOTLESS_MIN_CHARS,
  type PlayerStats,
} from '@sushi/shared';

const RACES = ['PUBLIC', 'PRIVATE'];

type GameStats = Pick<
  PlayerStats,
  | 'endlessBest'
  | 'senseiLessons'
  | 'bossWins'
  | 'defenseBest'
  | 'defenseFlawless'
  | 'raidWins'
  | 'raidClean'
  | 'rescues'
  | 'runWins'
>;

function readMeta(text: string): Record<string, unknown> {
  try {
    const value: unknown = JSON.parse(text);
    return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

const count = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0);

async function gameStats(prisma: PrismaClient, userId: string): Promise<GameStats> {
  const rows = await prisma.gameResult.findMany({
    where: { userId },
    select: { game: true, score: true, meta: true },
  });
  const s: GameStats = { ...NO_STATS };
  for (const { game, score, meta } of rows) {
    if (game === 'ENDLESS') s.endlessBest = Math.max(s.endlessBest, score);
    if (game === 'SENSEI') s.senseiLessons += 1;
    if (game === 'BOSS' && score === 1) s.bossWins += 1;
    if (game === 'RUN' && score === 1) s.runWins += 1;
    if (game === 'DEFENSE') {
      s.defenseBest = Math.max(s.defenseBest, score);
      if (readMeta(meta).flawless === true && score >= FLAWLESS_MIN_WAVE) s.defenseFlawless = 1;
    }
    if (game === 'RAID') {
      const m = readMeta(meta);
      s.rescues += count(m.saves) + count(m.revives);
      if (score === 1) {
        s.raidWins += 1;
        if (m.teamDowned === false) s.raidClean = 1;
      }
    }
  }
  return s;
}

/** Everything the achievements look at, worked out from what is stored. */
export async function playerStats(prisma: PrismaClient, userId: string): Promise<PlayerStats> {
  const finished = { userId, finished: true };
  const won = { userId, place: 1, race: { racerCount: { gte: 2 } } };
  const [
    finishedRaces,
    wins,
    best,
    spotless,
    suddenRows,
    foggy,
    codeFinishes,
    days,
    games,
    practiceFinishes,
  ] = await Promise.all([
    prisma.raceResult.count({ where: { ...finished, mode: { in: RACES } } }),
    prisma.raceResult.count({ where: { ...won, mode: { in: RACES } } }),
    prisma.raceResult.aggregate({ where: { ...finished, ranked: true }, _max: { wpm: true } }),
    prisma.raceResult.count({
      where: { ...finished, accuracy: 100, progressChars: { gte: SPOTLESS_MIN_CHARS } },
    }),
    prisma.raceResult.findMany({
      where: { ...won, mode: 'PRIVATE', rules: { contains: 'SD' } },
      select: { rules: true },
    }),
    prisma.raceResult.findMany({
      where: { ...finished, rules: { contains: 'FOG:' } },
      select: { rules: true },
    }),
    prisma.raceResult.count({ where: { ...finished, textKind: 'code' } }),
    prisma.dailyAttempt.findMany({
      where: { userId, finishedAt: { not: null } },
      select: { date: true },
    }),
    gameStats(prisma, userId),
    prisma.raceResult.count({ where: { ...finished, mode: 'PRACTICE' } }),
  ]);
  return {
    ...games,
    finishedRaces,
    wins,
    bestWpm: best._max.wpm ?? 0,
    spotless: Math.min(1, spotless),
    spotlessRaces: spotless,
    practiceFinishes,
    dailyStreak: longestStreak(days.map((d) => d.date)),
    suddenWins: suddenRows.filter((r) => decodeRules(r.rules).suddenDeath).length,
    whiteout: foggy.filter((r) => decodeRules(r.rules).fog === 'WHITEOUT').length,
    codeFinishes,
  };
}

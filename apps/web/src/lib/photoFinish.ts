import type { RacerDTO, RaceSnapshot } from '@sushi/shared';

/** Close endings: when to replay one, and where everyone was. */

export const PHOTO_GAP_MS = 500;
export const PHOTO_LEAD_MS = 2000;
export const PHOTO_TAIL_MS = 300;
export const PHOTO_SPEED = 0.25;
export const PHOTO_MAX_RACERS = 4;

export interface TickSample {
  /** server time */
  at: number;
  /** racerId → characters reached */
  progress: Record<string, number>;
}

export interface PhotoFinishResult {
  first: RacerDTO;
  second: RacerDTO;
  gapMs: number;
}

/** finishers, fastest first */
function finishers(snapshot: RaceSnapshot): RacerDTO[] {
  return snapshot.racers
    .filter((r) => r.status === 'FINISHED' && r.durationMs !== null)
    .sort((a, b) => (a.durationMs ?? 0) - (b.durationMs ?? 0));
}

/** The top two, if the race is over and they finished close together. */
export function photoFinish(snapshot: RaceSnapshot): PhotoFinishResult | null {
  if (snapshot.status !== 'FINISHED') return null;
  const [first, second] = finishers(snapshot);
  if (!first || !second) return null;
  const gapMs = (second.durationMs ?? 0) - (first.durationMs ?? 0);
  return gapMs <= PHOTO_GAP_MS ? { first, second, gapMs } : null;
}

/** Everyone who finished within the photo's gap of the winner, four at most. */
export function contenders(snapshot: RaceSnapshot): RacerDTO[] {
  const all = finishers(snapshot);
  const best = all[0]?.durationMs ?? 0;
  return all.filter((r) => (r.durationMs ?? 0) - best <= PHOTO_GAP_MS).slice(0, PHOTO_MAX_RACERS);
}

/**
 * Where a racer was at server time `t`: between the recorded ticks, with the finish as the last
 * point. `L` is the length of the text.
 */
export function positionAt(
  history: readonly TickSample[],
  racer: Pick<RacerDTO, 'racerId' | 'durationMs'>,
  goAt: number,
  L: number,
  t: number,
): number {
  const finishAt = goAt + (racer.durationMs ?? Infinity);
  if (t >= finishAt) return L;
  let before: [number, number] = [goAt, 0];
  for (const sample of history) {
    const reached = sample.progress[racer.racerId];
    if (reached === undefined || sample.at <= goAt || sample.at >= finishAt) continue;
    const point: [number, number] = [sample.at, Math.min(L, reached)];
    if (sample.at >= t) return between(before, point, t);
    before = point;
  }
  return Number.isFinite(finishAt) ? between(before, [finishAt, L], t) : before[1];
}

function between([t0, p0]: [number, number], [t1, p1]: [number, number], t: number) {
  if (t <= t0 || t1 <= t0) return p0;
  return p0 + ((p1 - p0) * (t - t0)) / (t1 - t0);
}

/** Everything needed to replay and to draw one close finish. */
export interface PhotoData {
  raceId: string;
  racers: RacerDTO[];
  history: TickSample[];
  goAt: number;
  L: number;
  gapMs: number;
  title: string;
}

export function photoData(snapshot: RaceSnapshot, history: TickSample[]): PhotoData | null {
  const result = photoFinish(snapshot);
  if (!result || snapshot.goAt === null) return null;
  return {
    raceId: snapshot.raceId,
    racers: contenders(snapshot),
    history,
    goAt: snapshot.goAt,
    L: snapshot.passage.text.length,
    gapMs: result.gapMs,
    title: snapshot.passage.title,
  };
}

/** the replay's window, in server time; `photo` is the moment the winner arrives */
export function replayWindow({ racers, goAt }: PhotoData) {
  const photo = goAt + (racers[0]?.durationMs ?? 0);
  const second = goAt + (racers[1]?.durationMs ?? 0);
  return { start: photo - PHOTO_LEAD_MS, photo, end: second + PHOTO_TAIL_MS };
}

/** Each racer's place on the zoomed stretch at time `t`: 0 at its start, 1 on the line. */
export function zoomedAt(data: PhotoData, t: number): number[] {
  const { history, goAt, L, racers } = data;
  const { start } = replayWindow(data);
  const reach = (time: number) => racers.map((r) => positionAt(history, r, goAt, L, time));
  // the stretch begins where the last of them was when the replay starts
  const from = Math.min(L - 1, ...reach(start));
  return reach(t).map((p) => Math.max(0, (p - from) / (L - from)));
}

export const gapText = (gapMs: number) => `by ${(gapMs / 1000).toFixed(2)} s`;

import { segmentBoundaries, type Rng } from '@sushi/shared';

/** ARCH §12.3 – bot WPM from the humans' average rating. */
export function botTargetWpm(base: number, rng: Rng): number {
  return Math.min(130, Math.max(20, Math.round(base * rng.uniform(0.75, 1.15))));
}

/**
 * ARCH §12.4 – precomputed bot progress. Each word segment takes
 * length / speed × U(0.85, 1.15), with an 8 % chance of a 300–900 ms pause before it.
 */
export class Bot {
  /** ms since GO at which each segment starts */
  private readonly segStart: number[] = [];
  private readonly segDur: number[] = [];
  private readonly bounds: number[];
  readonly finishMs: number;

  constructor(
    readonly text: string,
    readonly targetWpm: number,
    rng: Rng,
  ) {
    this.bounds = segmentBoundaries(text);
    const charsPerMs = (targetWpm * 5) / 60000;
    let t = 0;
    for (let i = 0; i < this.bounds.length - 1; i++) {
      const len = (this.bounds[i + 1] ?? 0) - (this.bounds[i] ?? 0);
      if (rng.next() < 0.08) t += rng.uniform(300, 900);
      const dur = (len / charsPerMs) * rng.uniform(0.85, 1.15);
      this.segStart.push(t);
      this.segDur.push(dur);
      t += dur;
    }
    this.finishMs = Math.ceil(t);
  }

  /** progressChars at msSinceGo */
  progressAt(msSinceGo: number): number {
    if (msSinceGo >= this.finishMs) return this.text.length;
    if (msSinceGo <= 0) return 0;
    // binary search for the last segment that started at or before t
    let lo = 0;
    let hi = this.segStart.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if ((this.segStart[mid] ?? 0) <= msSinceGo) lo = mid;
      else hi = mid - 1;
    }
    const start = this.bounds[lo] ?? 0;
    const len = (this.bounds[lo + 1] ?? start) - start;
    const frac = Math.min(
      1,
      Math.max(0, (msSinceGo - (this.segStart[lo] ?? 0)) / (this.segDur[lo] || 1)),
    );
    return Math.min(this.text.length, start + Math.floor(frac * len));
  }
}

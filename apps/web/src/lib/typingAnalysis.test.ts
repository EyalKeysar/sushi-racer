import { describe, expect, it } from 'vitest';
import {
  keyFor,
  keyStats,
  newRecording,
  recordAttempt,
  recordProgress,
  speedScale,
  speedSeries,
  wordSpeeds,
} from './typingAnalysis';

describe('typingAnalysis', () => {
  it('records each char the first time it is reached', () => {
    const rec = newRecording();
    recordProgress(rec, 2, 100);
    recordProgress(rec, 1, 150); // backspace: no change
    recordProgress(rec, 3, 300);
    expect(rec.reachedAt).toEqual([100, 100, 300]);
  });

  it('computes per-word WPM including the time after the previous space', () => {
    // "ab cd": a@100 b@200 ' '@300 c@900 d@1500
    const ws = wordSpeeds('ab cd', [100, 200, 300, 900, 1500]);
    expect(ws.map((w) => w.word)).toEqual(['ab', 'cd']);
    expect(ws[0]!.wpm).toBeCloseTo(2 / 5 / (200 / 60000)); // 120
    expect(ws[1]!.wpm).toBeCloseTo(2 / 5 / (1200 / 60000)); // 20
  });

  it('skips words whose timing is unknown (resumed after reload)', () => {
    const ws = wordSpeeds('ab cd', [NaN, NaN, NaN, 900, 1500]);
    expect(ws.map((w) => w.word)).toEqual([]); // "cd" starts after an unknown space time
    const ws2 = wordSpeeds('ab cd ef', [NaN, NaN, NaN, 900, 1500, 1600, 1700, 1800]);
    expect(ws2.map((w) => w.word)).toEqual(['ef']);
  });

  it('samples speed over a 3 s window, ending at the finish', () => {
    // 10 chars in the first 2 s (60 WPM), then 10 chars over the next 8 s
    const reached = [
      ...Array.from({ length: 10 }, (_, i) => (i + 1) * 200),
      ...Array.from({ length: 10 }, (_, i) => 2000 + (i + 1) * 800),
    ];
    const s = speedSeries(reached)!;
    expect(s.startMs).toBe(0);
    expect(s.endMs).toBe(10000);
    expect(s.average).toBeCloseTo(24); // 20 chars in 10 s
    expect(s.points[0]).toEqual({ t: 1000, wpm: 60 });
    expect(s.points.at(-1)!.t).toBe(10000);
    expect(s.points.at(-1)!.wpm).toBeLessThan(20); // slow ending
    expect(s.points.length).toBeLessThanOrEqual(101);
  });

  it('starts the speed graph where timing is known after a reload', () => {
    const s = speedSeries([NaN, NaN, 5000, 5200, 5400, 7000])!;
    expect(s.startMs).toBe(5000);
    expect(s.average).toBeCloseTo(18); // 3 chars in 2 s
    expect(speedSeries([])).toBeNull();
    expect(speedSeries([NaN, NaN])).toBeNull();
  });

  it('maps characters to physical keys', () => {
    expect(keyFor('A')).toBe('a');
    expect(keyFor('?')).toBe('/');
    expect(keyFor('"')).toBe("'");
    expect(keyFor(' ')).toBe('space');
  });

  it('aggregates key errors and speed', () => {
    const rec = newRecording();
    rec.reachedAt = [100, 300, 400]; // "Aaa": a,a,a – first skipped for speed
    recordAttempt(rec, 'A', false);
    recordAttempt(rec, 'A', true);
    recordAttempt(rec, 'a', true);
    recordAttempt(rec, 'a', true);
    const k = keyStats('Aaa', rec).get('a')!;
    expect(k.attempts).toBe(4);
    expect(k.errors).toBe(1);
    expect(k.errorPct).toBe(25);
    expect(k.avgMs).toBe(150); // (200 + 100) / 2
  });

  it('scales speeds between the 10th and 90th percentile', () => {
    const s = speedScale([10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110]);
    expect(s(0)).toBe(0);
    expect(s(1000)).toBe(1);
    const times = speedScale([100, 200, 300], false);
    expect(times(100)).toBe(1); // shortest time = fastest
  });

  it('keeps near-uniform speeds near the middle of the scale', () => {
    const s = speedScale([98, 99, 100, 101, 102]);
    expect(s(98)).toBeGreaterThan(0.4);
    expect(s(102)).toBeLessThan(0.6);
  });
});

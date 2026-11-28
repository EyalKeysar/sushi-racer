import { describe, expect, it } from 'vitest';
import { mulberry32 } from './rng';

describe('mulberry32', () => {
  it('is deterministic per seed', () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    const seqA = Array.from({ length: 5 }, () => a.next());
    const seqB = Array.from({ length: 5 }, () => b.next());
    expect(seqA).toEqual(seqB);
    expect(mulberry32(43).next()).not.toBe(seqA[0]);
  });

  it('produces values in range', () => {
    const r = mulberry32(7);
    for (let i = 0; i < 1000; i++) {
      const n = r.next();
      expect(n).toBeGreaterThanOrEqual(0);
      expect(n).toBeLessThan(1);
      const k = r.int(3, 6);
      expect(k).toBeGreaterThanOrEqual(3);
      expect(k).toBeLessThan(6);
      const u = r.uniform(0.75, 1.15);
      expect(u).toBeGreaterThanOrEqual(0.75);
      expect(u).toBeLessThan(1.15);
    }
    expect(['a', 'b']).toContain(r.pick(['a', 'b']));
  });
});

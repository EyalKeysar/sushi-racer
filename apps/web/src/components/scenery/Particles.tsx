import { useMemo } from 'react';
import { mulberry32, type ThemeSpec } from '@sushi/shared';
import { useReducedMotion } from '../../hooks/useMediaQuery';

export type ParticleKind = Exclude<ThemeSpec['particles'], 'none'>;

export const PARTICLE_COUNT: Record<ParticleKind, number> = {
  petals: 18,
  bubbles: 20,
  stars: 30,
  rain: 30,
  bits: 24,
};

/** seconds for one trip, shortest and longest */
const DURATIONS: Record<ParticleKind, readonly [number, number]> = {
  petals: [9, 16],
  bubbles: [10, 18],
  stars: [2, 6],
  rain: [0.9, 1.6],
  bits: [6, 12],
};

const SEED = 20260;

/** Petals, rain and the like. The same places every time; none with reduced motion. */
export function Particles({ kind }: { kind: ParticleKind }) {
  const reduced = useReducedMotion();
  const pieces = useMemo(() => {
    const rng = mulberry32(SEED);
    const [min, max] = DURATIONS[kind];
    return Array.from({ length: PARTICLE_COUNT[kind] }, (_, i) => {
      const duration = rng.uniform(min, max);
      return {
        i,
        text: kind === 'bits' ? String(rng.int(0, 2)) : '',
        style: {
          left: `${rng.uniform(0, 100).toFixed(2)}%`,
          // only stars stay where they are put
          top: kind === 'stars' ? `${rng.uniform(0, 100).toFixed(2)}%` : undefined,
          animationDuration: `${duration.toFixed(2)}s`,
          // negative: already on the way when the page opens
          animationDelay: `${(-rng.uniform(0, duration)).toFixed(2)}s`,
        },
      };
    });
  }, [kind]);

  if (reduced) return null;
  return (
    <>
      {pieces.map((p) => (
        <span
          key={p.i}
          data-testid="particle"
          className={`scenery-anim particle particle-${kind}`}
          style={p.style}
        >
          {p.text}
        </span>
      ))}
    </>
  );
}

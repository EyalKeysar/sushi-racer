import { FINGER_NAMES, FINGERS, type Finger, type FingerStat } from '@sushi/shared';

/** where each finger sits in the 260 × 120 drawing: centre, tip, length, tilt */
const SHAPES: Record<Finger, { x: number; y: number; h: number; tilt: number }> = {
  LP: { x: 16, y: 40, h: 46, tilt: -10 },
  LR: { x: 37, y: 26, h: 58, tilt: -4 },
  LM: { x: 59, y: 20, h: 64, tilt: 0 },
  LI: { x: 81, y: 28, h: 56, tilt: 5 },
  LT: { x: 96, y: 64, h: 36, tilt: 40 },
  RT: { x: 164, y: 64, h: 36, tilt: -40 },
  RI: { x: 179, y: 28, h: 56, tilt: -5 },
  RM: { x: 201, y: 20, h: 64, tilt: 0 },
  RR: { x: 223, y: 26, h: 58, tilt: 4 },
  RP: { x: 244, y: 40, h: 46, tilt: 10 },
};

const WIDTH = 17;

export interface HandsProps {
  /** colours the fingers by speed and prints their error rate */
  stats?: Record<Finger, FingerStat>;
  /** fingers to light up (the guide and the replay) */
  active?: Finger[];
}

function name(finger: Finger, stat: FingerStat | undefined, active: boolean): string {
  const base = FINGER_NAMES[finger];
  if (!stat) return active ? `${base}: next` : base;
  if (stat.attempts === 0 && stat.avgMs === null) return `${base}: not used`;
  const speed = stat.avgMs === null ? '' : `, ${Math.round(stat.avgMs)} ms`;
  return `${base}: ${Math.round(stat.errorPct)}% errors${speed}`;
}

/** 0 for the fastest finger, 100 for the slowest */
function slowness(stats: Record<Finger, FingerStat>): (ms: number) => number {
  const times = FINGERS.flatMap((f) => (stats[f].avgMs === null ? [] : [stats[f].avgMs]));
  const lo = Math.min(...times);
  const hi = Math.max(...times);
  return (ms) => (hi > lo ? Math.round(((ms - lo) / (hi - lo)) * 100) : 0);
}

/** Two hands, one shape per finger. */
export function Hands({ stats, active = [] }: HandsProps) {
  const slow = stats ? slowness(stats) : null;

  function fill(finger: Finger): string {
    if (active.includes(finger)) return 'var(--sr-primary)';
    const ms = stats?.[finger].avgMs;
    if (ms === undefined || ms === null || !slow) return 'var(--sr-surface-2)';
    return `color-mix(in srgb, var(--sr-error) ${slow(ms)}%, var(--sr-success))`;
  }

  return (
    <svg
      viewBox="0 0 260 128"
      className="h-auto w-full max-w-md"
      role="group"
      aria-label="Your hands"
    >
      {/* palms */}
      <rect x={10} y={72} width={88} height={44} rx={20} fill="var(--sr-surface-2)" />
      <rect x={162} y={72} width={88} height={44} rx={20} fill="var(--sr-surface-2)" />
      {FINGERS.map((finger) => {
        const s = SHAPES[finger];
        const stat = stats?.[finger];
        const on = active.includes(finger);
        const label = name(finger, stat, on);
        return (
          <g key={finger}>
            <rect
              data-testid={`finger-${finger}`}
              data-active={on || undefined}
              role="img"
              aria-label={label}
              x={s.x - WIDTH / 2}
              y={s.y}
              width={WIDTH}
              height={s.h}
              rx={WIDTH / 2}
              transform={`rotate(${s.tilt} ${s.x} ${s.y + s.h})`}
              style={{ fill: fill(finger) }}
              stroke="var(--sr-text)"
              strokeWidth={on ? 2.5 : 1}
            >
              <title>{label}</title>
            </rect>
            {stat && stat.attempts > 0 && (
              <text
                x={s.x}
                // a thumb leans into its neighbour, so its number goes underneath
                y={finger.endsWith('T') ? 122 : s.y - 5}
                textAnchor="middle"
                fontSize={9}
                fill="var(--sr-text)"
                aria-hidden="true"
              >
                {Math.round(stat.errorPct)}%
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

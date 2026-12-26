import type { CSSProperties, ReactNode } from 'react';
import { mulberry32, type ThemeToken } from '@sushi/shared';

/**
 * A theme colour sunk into the background. Far things take a small share and near things a large
 * one, so distance reads as haze, and the drawing also follows the colours of a player's theme.
 */
export const mix = (token: ThemeToken, percent: number, base: ThemeToken = 'bg') =>
  `color-mix(in srgb, var(--sr-${token}) ${percent}%, var(--sr-${base}))`;

type Vars = Record<`--${string}`, string | number>;

/** the ways things move; each is a `.sc-*` class in styles/sceneryMotion.css */
export type Motion =
  | 'cross'
  | 'bob'
  | 'swing'
  | 'rise'
  | 'pulse'
  | 'neon'
  | 'step'
  | 'hop'
  | 'coin'
  | 'jelly'
  | 'meteor'
  | 'code'
  | 'blink'
  | 'ripple'
  | 'tip'
  | 'spurt'
  | 'flame'
  | 'burst';

interface MoveProps {
  kind: Motion;
  /** seconds for one round */
  s: number;
  /** seconds already gone when the page opens */
  at?: number;
  /** the point it turns or grows around, within its own box */
  origin?: string;
  vars?: Vars;
  children: ReactNode;
}

/**
 * Moves what is inside it. Without motion (reduced motion) it rests exactly where it is drawn, so
 * draw things where they should stand in a still picture.
 */
export function Move({ kind, s, at = 0, origin, vars, children }: MoveProps) {
  const style = {
    animationDuration: `${s}s`,
    animationDelay: `${-at}s`,
    ...(origin && { transformOrigin: origin }),
    ...vars,
  } as CSSProperties;
  return (
    <g className={`scenery-anim sc-${kind}`} style={style}>
      {children}
    </g>
  );
}

/** Keeps what stands at one edge of the picture in sight on narrow screens. */
export const Side = ({ at, children }: { at: 'left' | 'right'; children: ReactNode }) => (
  <g className={`scene-${at}`}>{children}</g>
);

/** Puts children at a point, optionally scaled (negative x mirrors). */
export const At = ({
  x,
  y,
  sx = 1,
  sy = Math.abs(sx),
  children,
}: {
  x: number;
  y: number;
  sx?: number;
  sy?: number;
  children: ReactNode;
}) => <g transform={`translate(${x} ${y}) scale(${sx} ${sy})`}>{children}</g>;

/** Flat-topped blocks side by side, from [width, height] pairs, standing on the bottom edge. */
export const skyline = (from: number, blocks: ReadonlyArray<readonly [number, number]>) =>
  `M${from} 600${blocks.map(([w, h]) => `V${600 - h}h${w}`).join('')}V600Z`;

/** Small lit windows scattered over a wall; the same ones every time. */
export function windowGrid(seed: number, x: number, y: number, w: number, h: number, lit = 0.4) {
  const rng = mulberry32(seed);
  let path = '';
  for (let wy = y + 10; wy < y + h - 10; wy += 15) {
    for (let wx = x + 8; wx < x + w - 10; wx += 12) {
      if (rng.uniform(0, 1) < lit) path += `M${wx} ${wy}h6v8h-6z`;
    }
  }
  return path;
}

/** Points scattered over a box; the same ones every time. */
export function scatter(seed: number, count: number, w: number, h: number) {
  const rng = mulberry32(seed);
  return Array.from({ length: count }, () => ({
    x: Math.round(rng.uniform(0, w)),
    y: Math.round(rng.uniform(0, h)),
    k: rng.uniform(0, 1),
  }));
}

/** A round paper lantern hanging from (0, 0), 1 = 40 wide. The glow answers the finish. */
export function PaperLantern({ dim = 100 }: { dim?: number }) {
  return (
    <>
      <path d="M0 0V12" stroke={mix('text-muted', 60)} strokeWidth={2} />
      <circle cy={40} r={44} fill={mix('primary', dim)} opacity={0.12} />
      <ellipse cy={40} rx={21} ry={25} fill={mix('noren', dim)} />
      <ellipse
        cy={40}
        rx={15}
        ry={20}
        fill={mix('primary', dim)}
        className="scenery-react scenery-dim"
      />
      <path
        d="M-18 27Q0 32 18 27M-21 37Q0 43 21 37M-20 48Q0 54 20 48M-15 58Q0 63 15 58"
        fill="none"
        stroke={mix('wood-dark', dim)}
        strokeWidth={1.5}
        opacity={0.7}
      />
      <path d="M-11 11h22v6h-22zM-9 63h18v5h-18z" fill={mix('wood-dark', dim, 'noren')} />
      <path d="M0 68v12M-4 68v8M4 68v8" stroke={mix('noren', dim)} strokeWidth={2} />
    </>
  );
}

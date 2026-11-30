/** The three belts, drawn in a 1000 × 500 picture, and where things are along them. */

export const MAP_W = 1000;
export const MAP_H = 500;

export type Point = readonly [number, number];

export const LAYOUTS = {
  zigzag: {
    name: 'Zigzag',
    points: [
      [0, 80],
      [800, 80],
      [800, 250],
      [200, 250],
      [200, 420],
      [1000, 420],
    ],
  },
  spiral: {
    name: 'Spiral',
    points: [
      [0, 60],
      [940, 60],
      [940, 440],
      [80, 440],
      [80, 180],
      [760, 180],
      [760, 320],
      [400, 320],
    ],
  },
  river: {
    name: 'River',
    points: [
      [0, 250],
      [160, 100],
      [340, 400],
      [520, 100],
      [700, 400],
      [860, 150],
      [1000, 250],
    ],
  },
} as const satisfies Record<string, { name: string; points: readonly Point[] }>;

export type LayoutId = keyof typeof LAYOUTS;
export const LAYOUT_IDS = Object.keys(LAYOUTS) as LayoutId[];

const segmentLength = (a: Point, b: Point) => Math.hypot(b[0] - a[0], b[1] - a[1]);

export function pathLength(points: readonly Point[]): number {
  return points.slice(1).reduce((sum, p, i) => sum + segmentLength(points[i] as Point, p), 0);
}

/** The place a fraction (0–1) of the way along, and which way the belt runs there. */
export function along(points: readonly Point[], fraction: number) {
  let left = Math.min(1, Math.max(0, fraction)) * pathLength(points);
  let a = points[0] as Point;
  let b = a;
  for (let i = 1; i < points.length; i++) {
    b = points[i] as Point;
    const length = segmentLength(a, b);
    if (left <= length || i === points.length - 1) {
      const t = length ? Math.min(1, left / length) : 0;
      return {
        x: a[0] + (b[0] - a[0]) * t,
        y: a[1] + (b[1] - a[1]) * t,
        dx: (b[0] - a[0]) / (length || 1),
        dy: (b[1] - a[1]) / (length || 1),
      };
    }
    left -= length;
    a = b;
  }
  return { x: a[0], y: a[1], dx: 1, dy: 0 };
}

/** SVG points for the belt between two positions (0–100), corners included. */
export function stretch(points: readonly Point[], from: number, to: number): string {
  const samples: string[] = [];
  for (let p = from; p < to; p += 1) {
    const { x, y } = along(points, p / 100);
    samples.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }
  const end = along(points, to / 100);
  samples.push(`${end.x.toFixed(1)},${end.y.toFixed(1)}`);
  return samples.join(' ');
}

/** how far from its spot a tower may stand, nearest first */
const BESIDE = [50, 62, 76, 90];
/** a tower this far from every part of the belt does not touch it */
const CLEAR = 48;
const EDGE = 26;

/** the distance from a point to the nearest part of the belt */
export function clearance(points: readonly Point[], x: number, y: number): number {
  return Math.min(
    ...points.slice(1).map((b, i) => {
      const a = points[i] as Point;
      const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
      const along = ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1);
      const t = Math.max(0, Math.min(1, along));
      return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy);
    }),
  );
}

/**
 * Where a tower stands: beside its spot on the belt, inside the picture, as near as it can be
 * without sitting on the belt (corners and bends bring other stretches close).
 */
export function towerPlace(points: readonly Point[], position: number) {
  const { x, y, dx, dy } = along(points, position / 100);
  const places = BESIDE.flatMap((d) =>
    [1, -1].map((sign) => ({ x: x - dy * d * sign, y: y + dx * d * sign })),
  ).filter((p) => p.x >= EDGE && p.x <= MAP_W - EDGE && p.y >= EDGE && p.y <= MAP_H - EDGE);
  const room = places.map((p) => clearance(points, p.x, p.y));
  const first = room.findIndex((r) => r >= CLEAR);
  const best = first === -1 ? room.indexOf(Math.max(...room)) : first;
  return places[best] ?? { x, y };
}

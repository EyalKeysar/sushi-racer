const P = 24;

/** a blocky shape from rows of [from, width] in pixels of size `P` */
const blocks = (x: number, y: number, rows: ReadonlyArray<readonly [number, number]>) =>
  rows
    .map(([from, width], i) => `M${x + from * P} ${y + i * P}h${width * P}v${P}h${-width * P}z`)
    .join('');

const CLOUD = [
  [2, 3],
  [1, 6],
  [0, 8],
] as const;
const HILL = [
  [5, 2],
  [4, 4],
  [3, 6],
  [2, 8],
  [1, 10],
  [0, 12],
] as const;

/** 8-bit: clouds and hills made of squares. Near the finish a goal flag pops up. */
export function PixelScenery() {
  return (
    <>
      <g className="scenery-anim scenery-drift" fill="var(--sr-surface-2)">
        <path d={blocks(60, 90, CLOUD)} />
        <path d={blocks(880, 160, CLOUD)} />
      </g>
      <g fill="var(--sr-success)" opacity={0.45}>
        <path d={blocks(-48, 456, HILL)} />
        <path d={blocks(960, 456, HILL)} />
        <path d={blocks(180, 528, HILL.slice(0, 3))} />
      </g>
      <g className="scenery-react scenery-appear">
        <rect x={1104} y={372} width={8} height={90} fill="var(--sr-text)" />
        <path d="M1112 372 h48 v24 h-24 v12 h-24 Z" fill="var(--sr-primary)" />
      </g>
    </>
  );
}

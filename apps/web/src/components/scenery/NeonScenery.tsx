/** a skyline at night: [x, width, height] of each tower */
const TOWERS: ReadonlyArray<readonly [number, number, number]> = [
  [0, 90, 250],
  [96, 70, 180],
  [172, 110, 320],
  [290, 60, 150],
  [356, 100, 230],
  [760, 90, 200],
  [856, 130, 340],
  [992, 70, 190],
  [1068, 132, 280],
];

const SIGNS: ReadonlyArray<readonly [number, number, string]> = [
  [200, 320, 'すし'],
  [890, 300, 'ラーメン'],
  [30, 390, '寿司'],
  [1100, 360, '茶'],
];

/** Neon Tokyo: towers and signs. Near the finish the lights brighten. */
export function NeonScenery() {
  return (
    <>
      <g fill="var(--sr-surface-2)">
        {TOWERS.map(([x, w, h]) => (
          <rect key={x} x={x} y={600 - h} width={w} height={h} />
        ))}
      </g>
      <g fill="var(--sr-link)" className="scenery-react scenery-dim">
        {TOWERS.flatMap(([x, w, h]) =>
          [18, 54, 96].map((dy) => (
            <rect key={`${x}-${dy}`} x={x + w / 4} y={600 - h + dy} width={w / 2} height={4} />
          )),
        )}
      </g>
      <g fontSize={34} fontWeight={700} textAnchor="middle">
        {SIGNS.map(([x, y, text], i) => (
          <text
            key={text}
            x={x + 26}
            y={y}
            fill={i % 2 ? 'var(--sr-link)' : 'var(--sr-primary)'}
            className="scenery-anim scenery-flicker"
            style={{ animationDelay: `${i * 0.7}s` }}
          >
            {text}
          </text>
        ))}
      </g>
    </>
  );
}

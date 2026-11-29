const WEEDS = [30, 80, 130, 1060, 1115, 1170];
/** [x, y, size, faces right] */
const FISH: ReadonlyArray<readonly [number, number, number, boolean]> = [
  [70, 180, 1, true],
  [150, 300, 0.7, true],
  [1060, 220, 0.9, false],
  [990, 360, 0.6, false],
];

/** Deep Sea: seaweed and fish. Near the finish the fish gather. */
export function SeaScenery() {
  return (
    <>
      <g
        fill="none"
        stroke="var(--sr-success)"
        strokeWidth={12}
        strokeLinecap="round"
        opacity={0.4}
      >
        {WEEDS.map((x, i) => (
          <path
            key={x}
            d={`M${x} 610 q-30 -50 0 -100 q30 -50 0 -${90 + (i % 3) * 30}`}
            className="scenery-anim scenery-sway"
            style={{ animationDelay: `${-i * 0.9}s` }}
          />
        ))}
      </g>
      {FISH.map(([x, y, size, right]) => (
        <g
          key={`${x}-${y}`}
          className={`scenery-react ${right ? 'scenery-gather-right' : 'scenery-gather-left'}`}
        >
          <path
            d="M0 0 Q30 -26 60 0 Q30 26 0 0 L-22 -18 L-16 0 L-22 18 Z"
            transform={`translate(${x} ${y}) scale(${right ? size : -size} ${size})`}
            fill="var(--sr-link)"
            opacity={0.3}
          />
        </g>
      ))}
    </>
  );
}

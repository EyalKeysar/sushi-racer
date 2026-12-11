/** [x, y, r] clumps of maple leaves on the tree */
const LEAVES: ReadonlyArray<readonly [number, number, number]> = [
  [1010, 300, 60],
  [1080, 260, 70],
  [1150, 310, 60],
  [1060, 340, 50],
];
const MORE_LEAVES: ReadonlyArray<readonly [number, number, number]> = [
  [980, 350, 36],
  [1120, 230, 40],
  [1180, 360, 34],
];

/** one tier of the pagoda: a roof with turned-up ends over a wall */
const tier = (y: number, w: number) => (
  <g key={y}>
    <rect x={180 - w / 2 + 14} y={y} width={w - 28} height={80} fill="var(--sr-wood)" />
    <path
      d={`M${180 - w / 2 - 20} ${y - 4} Q${180 - w / 2} ${y} ${180 - w / 2 + 10} ${y - 16} L${
        180 + w / 2 - 10
      } ${y - 16} Q${180 + w / 2} ${y} ${180 + w / 2 + 20} ${y - 4} L${180 + w / 2} ${y + 6} L${
        180 - w / 2
      } ${y + 6} Z`}
      fill="var(--sr-wood-dark)"
    />
  </g>
);

/** Autumn Temple: a pagoda and a maple. Near the finish the maple flares red. */
export function TempleScenery() {
  return (
    <>
      <g opacity={0.55}>
        <line x1={180} y1={150} x2={180} y2={210} stroke="var(--sr-wood-dark)" strokeWidth={5} />
        {[220, 300, 380, 460, 540].map((y, i) => tier(y, 84 + i * 24))}
      </g>
      <path
        d="M1076 600 L1070 380 Q1060 330 1020 300 M1072 400 Q1100 330 1150 300"
        stroke="var(--sr-wood-dark)"
        strokeWidth={14}
        fill="none"
        strokeLinecap="round"
        opacity={0.6}
      />
      <g fill="var(--sr-primary)" opacity={0.45}>
        {LEAVES.map(([x, y, r]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r={r} />
        ))}
      </g>
      <g fill="var(--sr-error)" className="scenery-react scenery-appear">
        {MORE_LEAVES.map(([x, y, r]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r={r} opacity={0.5} />
        ))}
      </g>
      <rect y={584} width={1200} height={16} fill="var(--sr-border)" opacity={0.6} />
    </>
  );
}

/** [x, y] of each lantern, hanging from two strings */
const LANTERNS: ReadonlyArray<readonly [number, number]> = [
  [50, 108],
  [130, 128],
  [210, 136],
  [290, 128],
  [910, 128],
  [990, 136],
  [1070, 128],
  [1150, 108],
];

/** Lantern Festival: strings of paper lanterns over the stalls. Near the finish they glow. */
export function LanternScenery() {
  return (
    <>
      <g fill="none" stroke="var(--sr-text-muted)" strokeWidth={2} opacity={0.5}>
        <path d="M-20 70 Q170 150 360 70" />
        <path d="M840 70 Q1030 150 1220 70" />
      </g>
      {LANTERNS.map(([x, y], i) => (
        <g key={x} className="scenery-anim scenery-sway" style={{ animationDelay: `${-i * 0.8}s` }}>
          <line
            x1={x}
            y1={y - 26}
            x2={x}
            y2={y - 16}
            stroke="var(--sr-text-muted)"
            strokeWidth={2}
          />
          <rect x={x - 12} y={y - 18} width={24} height={5} rx={1} fill="var(--sr-wood)" />
          <ellipse cx={x} cy={y + 8} rx={20} ry={24} fill="var(--sr-noren)" opacity={0.85} />
          <ellipse
            cx={x}
            cy={y + 8}
            rx={10}
            ry={24}
            fill="none"
            stroke="var(--sr-wood-dark)"
            strokeWidth={1.5}
          />
          <rect x={x - 10} y={y + 30} width={20} height={5} rx={1} fill="var(--sr-wood)" />
          <ellipse
            cx={x}
            cy={y + 8}
            rx={13}
            ry={16}
            fill="var(--sr-primary)"
            className="scenery-react scenery-dim"
          />
        </g>
      ))}
      <g fill="var(--sr-surface-2)">
        <path d="M0 470 L60 430 L180 430 L240 470 Z" />
        <rect x={20} y={470} width={200} height={130} />
        <path d="M960 470 L1020 430 L1140 430 L1200 470 Z" />
        <rect x={980} y={470} width={200} height={130} />
      </g>
      <g fill="var(--sr-noren)" opacity={0.7}>
        {[30, 80, 130, 180, 990, 1040, 1090, 1140].map((x) => (
          <rect key={x} x={x} y={470} width={44} height={36} rx={2} />
        ))}
      </g>
    </>
  );
}

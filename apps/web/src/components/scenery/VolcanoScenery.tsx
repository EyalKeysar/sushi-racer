/** [x, y, r] puffs of smoke above the crater */
const SMOKE: ReadonlyArray<readonly [number, number, number]> = [
  [960, 150, 34],
  [1000, 110, 42],
  [1050, 80, 30],
  [930, 90, 24],
];

/** Volcano Grill: a smoking volcano and cooling lava. Near the finish the lava glows. */
export function VolcanoScenery() {
  return (
    <>
      {/* pushed right so the crater stays clear of the page's cards */}
      <g transform="translate(120 0)">
        <g fill="var(--sr-text-muted)" opacity={0.18} className="scenery-anim scenery-float">
          {SMOKE.map(([x, y, r]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r={r} />
          ))}
        </g>
        <path d="M700 600 L930 220 L1050 220 L1260 600 Z" fill="var(--sr-wood)" opacity={0.8} />
        <g className="scenery-react scenery-dim">
          <ellipse cx={990} cy={222} rx={62} ry={10} fill="var(--sr-primary)" />
          <path
            d="M960 224 Q950 300 975 360 Q990 420 960 480 L985 480 Q1010 400 995 340 Q980 280 1000 224 Z"
            fill="var(--sr-primary)"
          />
          <path
            d="M1020 224 Q1060 330 1100 400 L1112 396 Q1074 320 1040 224 Z"
            fill="var(--sr-link)"
          />
        </g>
      </g>
      <path d="M-40 600 L120 420 L260 600 Z" fill="var(--sr-wood)" opacity={0.6} />
      <path
        d="M-20 560 Q200 530 420 556 Q700 584 900 552 Q1060 530 1220 560 V600 H-20 Z"
        fill="var(--sr-wood-dark)"
      />
      <g stroke="var(--sr-primary)" strokeWidth={3} fill="none" opacity={0.5}>
        <path d="M60 574 l30 -8 l24 10 l40 -6" />
        <path d="M1060 580 l26 -10 l30 8" />
      </g>
    </>
  );
}

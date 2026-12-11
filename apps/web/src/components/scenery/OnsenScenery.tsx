/** [x, height] of the wisps above the pool */
const STEAM: ReadonlyArray<readonly [number, number]> = [
  [110, 90],
  [170, 120],
  [230, 80],
  [1010, 100],
  [1080, 130],
];

/** one curl of steam, drawn upwards from (x, 470) */
const wisp = (x: number, h: number) =>
  `M${x} 470 q-18 -${h / 4} 0 -${h / 2} q18 -${h / 4} 0 -${h / 2}`;

/** Winter Onsen: snowy peaks over a steaming hot spring. Near the finish the steam thickens. */
export function OnsenScenery() {
  return (
    <>
      <path
        d="M-40 600 L260 250 L420 420 L560 300 L820 600 Z"
        fill="var(--sr-border)"
        opacity={0.45}
      />
      <path d="M200 320 L260 250 L320 320 L290 306 L262 330 L236 308 Z" fill="var(--sr-surface)" />
      <path d="M520 346 L560 300 L604 350 L580 340 L560 356 L540 340 Z" fill="var(--sr-surface)" />
      <path d="M700 600 L980 280 L1240 600 Z" fill="var(--sr-border)" opacity={0.35} />
      <path
        d="M920 348 L980 280 L1046 352 L1016 340 L990 362 L962 342 Z"
        fill="var(--sr-surface)"
      />
      <ellipse cx={170} cy={500} rx={170} ry={34} fill="var(--sr-link)" opacity={0.3} />
      <ellipse cx={1050} cy={505} rx={140} ry={30} fill="var(--sr-link)" opacity={0.3} />
      <g fill="var(--sr-wood-dark)" opacity={0.5}>
        {[20, 60, 290, 320, 920, 1170].map((x, i) => (
          <ellipse key={x} cx={x} cy={500 + (i % 2) * 14} rx={26} ry={14} />
        ))}
      </g>
      <g fill="none" stroke="var(--sr-text-muted)" strokeWidth={8} strokeLinecap="round">
        {STEAM.map(([x, h], i) => (
          <path
            key={x}
            d={wisp(x, h)}
            opacity={0.3}
            className="scenery-anim scenery-float"
            style={{ animationDelay: `${-i * 1.7}s` }}
          />
        ))}
        <g className="scenery-react scenery-appear">
          {STEAM.map(([x, h]) => (
            <path key={x} d={wisp(x + 30, h * 1.4)} opacity={0.25} />
          ))}
        </g>
      </g>
    </>
  );
}

const WINDOWS = [60, 130, 200, 270, 880, 950, 1020, 1090];

/** Space Station: a ringed planet and a row of windows. Near the finish the windows light up. */
export function SpaceScenery() {
  return (
    <>
      <g className="scenery-anim scenery-float">
        <circle cx={1040} cy={170} r={74} fill="var(--sr-noren)" opacity={0.7} />
        <ellipse
          cx={1040}
          cy={170}
          rx={128}
          ry={28}
          fill="none"
          stroke="var(--sr-link)"
          strokeWidth={6}
          opacity={0.5}
          transform="rotate(-14 1040 170)"
        />
      </g>
      <rect y={520} width={1200} height={80} fill="var(--sr-surface-2)" />
      <g fill="var(--sr-surface)">
        {WINDOWS.map((x) => (
          <circle key={x} cx={x + 25} cy={560} r={22} />
        ))}
      </g>
      <g fill="var(--sr-focus)" className="scenery-react scenery-dim">
        {WINDOWS.map((x) => (
          <circle key={x} cx={x + 25} cy={560} r={15} />
        ))}
      </g>
    </>
  );
}

/** one row of curling waves, wider than the picture so it can drift */
const wave = (y: number) => `M-120 ${y} ${'q30 -34 60 0 q30 -34 60 0 '.repeat(12)}V600 H-120 Z`;

/** Edo Woodblock: a mountain, a sun and waves. Near the finish the sun rises. */
export function WoodblockScenery() {
  return (
    <>
      <circle
        cx={970}
        cy={300}
        r={60}
        fill="var(--sr-primary)"
        opacity={0.5}
        className="scenery-react scenery-rise"
      />
      <path
        d="M620 600 L900 300 L930 322 L950 300 L1240 600 Z"
        fill="var(--sr-noren)"
        opacity={0.35}
      />
      <path
        d="M850 354 L900 300 L930 322 L950 300 L1004 356 L975 344 L955 366 L928 346 L900 368 L880 342 Z"
        fill="var(--sr-surface)"
      />
      <g className="scenery-anim scenery-drift" fill="var(--sr-noren)">
        <path d={wave(520)} opacity={0.25} />
        <path d={wave(555)} opacity={0.35} />
      </g>
    </>
  );
}

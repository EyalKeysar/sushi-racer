import { At, mix, Move, PaperLantern, Side, skyline, windowGrid } from './scene';

const FAR = skyline(-20, [
  [70, 210], [50, 260], [64, 190], [40, 300], [70, 230], [56, 180], [90, 250], [44, 205],
  [70, 285], [60, 220], [84, 180], [50, 270], [70, 210], [56, 315], [80, 235], [50, 190],
  [70, 265], [64, 215], [90, 290], [60, 230],
] as const); // prettier-ignore

/** [x, width, height] */
const MID: ReadonlyArray<readonly [number, number, number]> = [
  [150, 96, 230],
  [262, 74, 160],
  [352, 90, 200],
  [735, 80, 175],
  [838, 104, 245],
  [958, 78, 190],
];

/** a tall sign hung on a wall: frame, tubes and letters */
function Sign({
  x,
  y,
  text,
  color,
  at,
}: Record<'x' | 'y' | 'at', number> & Record<'text' | 'color', string>) {
  const h = text.length * 34 + 16;
  return (
    <At x={x} y={y}>
      <rect x={-34} y={-12} width={68} height={h + 24} rx={12} fill={color} opacity={0.12} />
      <rect
        x={-21}
        width={42}
        height={h}
        rx={5}
        fill={mix('bg', 100)}
        stroke={color}
        strokeWidth={3}
      />
      <Move kind="neon" s={7 + at} at={at * 2}>
        <g fill={color} fontSize={29} fontWeight={700} textAnchor="middle">
          {[...text].map((glyph, i) => (
            <text key={i} y={36 + i * 34}>
              {glyph}
            </text>
          ))}
        </g>
      </Move>
    </At>
  );
}

/** a tower in front, with a lit edge, windows and a roof */
const Tower = ({ x, w, h, seed }: Record<'x' | 'w' | 'h' | 'seed', number>) => (
  <>
    <rect x={x} y={600 - h} width={w} height={h} fill="url(#neon-wall)" />
    <path d={`M${x} ${600 - h}h${w}v5h${-w}z`} fill={mix('primary', 55)} />
    <path
      d={windowGrid(seed, x, 600 - h, w, h - 70, 0.35)}
      fill={mix('warning-bg', 60, 'link')}
      opacity={0.55}
    />
  </>
);

/** Neon Tokyo: a wet street between glowing signs. Near the finish the lights brighten. */
export function NeonScenery() {
  return (
    <>
      <defs>
        <linearGradient id="neon-wall" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={mix('wood', 100)} />
          <stop offset="1" stopColor={mix('wood-dark', 60)} />
        </linearGradient>
        <linearGradient id="neon-beam" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="var(--sr-link)" stopOpacity="0.35" />
          <stop offset="1" stopColor="var(--sr-link)" stopOpacity="0" />
        </linearGradient>
        <radialGradient id="neon-haze">
          <stop offset="0" stopColor="var(--sr-noren)" stopOpacity="0.5" />
          <stop offset="1" stopColor="var(--sr-noren)" stopOpacity="0" />
        </radialGradient>
      </defs>

      <ellipse cx={600} cy={500} rx={760} ry={300} fill="url(#neon-haze)" />
      <Move kind="swing" s={13} origin="bottom center" vars={{ '--deg': '16deg' }}>
        <path d="M296 480L250 20h110L314 480z" fill="url(#neon-beam)" />
      </Move>
      <Move kind="swing" s={17} at={6} origin="bottom center" vars={{ '--deg': '-20deg' }}>
        <path d="M896 480L846 0h120L914 480z" fill="url(#neon-beam)" />
      </Move>

      <path d={FAR} fill={mix('wood', 42)} />
      <path d={windowGrid(3, -20, 330, 1240, 200, 0.12)} fill={mix('link', 45)} />
      {/* the tower everyone knows */}
      <g stroke={mix('primary', 62)} strokeWidth={4} fill="none">
        <path d="M548 600Q590 420 598 210M652 600Q610 420 602 210M600 210V150" />
        <path
          d="M560 540h80M572 480h56M582 420h36M589 360h22M566 510l64-60M634 510l-64-60M578 450l40-60M622 450l-40-60"
          strokeWidth={2.5}
        />
        <path d="M574 398h52v12h-52z" fill={mix('primary', 62)} />
      </g>
      <Move kind="pulse" s={3}>
        <circle cx={600} cy={148} r={5} fill="var(--sr-error)" />
      </Move>

      {MID.map(([x, w, h], i) => (
        <g key={x}>
          <rect x={x} y={600 - h} width={w} height={h} fill={mix('wood', 78)} />
          <path d={`M${x + w - 14} ${600 - h}h14v${h}h-14z`} fill={mix('wood-dark', 80)} />
          <path d={windowGrid(20 + i, x, 600 - h, w - 14, h - 90)} fill={mix('link', 62)} />
          <path
            d={`M${x + 14} ${600 - h}v-18h22v18M${x + w - 26} ${600 - h}v-34`}
            stroke={mix('wood', 78)}
            strokeWidth={4}
            fill={mix('wood', 78)}
          />
        </g>
      ))}

      {/* the elevated line, with a train every few seconds */}
      <Move kind="cross" s={15} vars={{ '--from': '-1000px', '--to': '1500px' }}>
        <path d="M330 456q0-24 26-24h330q14 0 20 24z" fill={mix('border', 90, 'surface-2')} />
        <path d="M330 450h376v3H330z" fill="var(--sr-primary)" />
        <path
          d="M346 438h34v9h-34zM392 438h34v9h-34zM438 438h34v9h-34zM498 438h34v9h-34zM544 438h34v9h-34zM590 438h34v9h-34zM640 438h34v9h-34z"
          fill="var(--sr-link)"
          opacity={0.8}
        />
      </Move>
      <path
        d="M-20 456h1240v12H-20zM90 468h16v132H90zM330 468h16v132h-16zM570 468h16v132h-16zM810 468h16v132h-16zM1050 468h16v132h-16z"
        fill={mix('wood-dark', 95)}
      />
      <path d="M-20 456h1240v2H-20z" fill={mix('link', 45)} />

      {/* the wet street and what it mirrors */}
      <path d="M-20 548h1240v60H-20z" fill={mix('belt', 100)} />
      <g className="scenery-react scenery-dim">
        {[40, 118, 205, 372, 548, 700, 880, 1000, 1090, 1165].map((x, i) => (
          <Move key={x} kind="pulse" s={3 + (i % 4)} at={i * 0.8} vars={{ '--lo': 0.35 }}>
            <path
              d={`M${x} 550h${18 + (i % 3) * 8}l5 50h-${28 + (i % 3) * 8}z`}
              fill={i % 2 ? 'var(--sr-link)' : 'var(--sr-primary)'}
              opacity={0.45}
            />
          </Move>
        ))}
      </g>

      <Side at="left">
        <Tower x={-20} w={140} h={390} seed={51} />
        <g className="scenery-react scenery-lit">
          <Sign x={88} y={236} text="すし" color="var(--sr-primary)" at={1} />
          <Sign x={28} y={290} text="居酒屋" color="var(--sr-link)" at={3} />
        </g>
        <path d="M-20 470h146l14 26H-20z" fill={mix('noren', 85)} />
        <path d="M-10 498h34v26h-34zM28 498h34v26H28zM66 498h34v26H66z" fill={mix('primary', 60)} />
        <Move kind="swing" s={5} origin="top center" vars={{ '--deg': '5deg' }}>
          <At x={122} y={494} sx={0.62}>
            <PaperLantern />
          </At>
        </Move>
      </Side>
      <Side at="right">
        <Tower x={1072} w={150} h={420} seed={77} />
        <g className="scenery-react scenery-lit">
          <Sign x={1108} y={220} text="ラーメン" color="var(--sr-link)" at={2} />
          <Sign x={1170} y={262} text="寿司" color="var(--sr-primary)" at={4} />
          {/* a neon bowl */}
          <Move kind="neon" s={9} at={3}>
            <path
              d="M1122 420h62q-4 30-31 30t-31-30zM1134 412q-6-10 2-18M1152 412q-6-10 2-18M1170 412q-6-10 2-18"
              fill="none"
              stroke="var(--sr-focus)"
              strokeWidth={4}
              strokeLinecap="round"
            />
          </Move>
        </g>
        <path d="M1078 470h142v26h-156z" fill={mix('link', 40)} />
        <path
          d="M1086 500h34v48h-34zM1128 500h84v30h-84z"
          fill={mix('warning-bg', 60, 'primary')}
          opacity={0.5}
        />
        <Move kind="swing" s={6} at={2} origin="top center" vars={{ '--deg': '5deg' }}>
          <At x={1076} y={494} sx={0.62}>
            <PaperLantern />
          </At>
        </Move>
      </Side>
    </>
  );
}

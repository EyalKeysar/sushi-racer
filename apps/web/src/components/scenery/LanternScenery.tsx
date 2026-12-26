import { At, mix, Move, PaperLantern, Side } from './scene';

/** spokes of a firework around (0, 0): an outer and an inner ring of sparks */
const SPARKS = Array.from({ length: 16 }, (_, i) => {
  const a = (i * Math.PI) / 8;
  const at = (r: number) => `${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`;
  return `M${at(i % 2 ? 22 : 34)}L${at(i % 2 ? 46 : 74)}`;
}).join('');

const FIREWORKS: ReadonlyArray<
  readonly [number, number, number, number, 'primary' | 'error' | 'correct']
> = [
  [300, 170, 1.1, 0, 'primary'],
  [860, 130, 1.3, 3.2, 'error'],
  [600, 220, 0.9, 6, 'correct'],
];

/** a lantern on a line, swinging from its string */
const Hung = ({ x, y, k, dim, i }: Record<'x' | 'y' | 'k' | 'dim' | 'i', number>) => (
  <Move
    kind="swing"
    s={4.5 + (i % 3)}
    at={i * 1.3}
    origin="top center"
    vars={{ '--deg': `${3 + (i % 2) * 2}deg` }}
  >
    <At x={x} y={y} sx={k}>
      <PaperLantern dim={dim} />
    </At>
  </Move>
);

/** a paper lantern set free: glows from below */
const SkyLantern = ({ x, y, k, s, at }: Record<'x' | 'y' | 'k' | 's' | 'at', number>) => (
  <Move
    kind="rise"
    s={s}
    at={at}
    origin="center"
    vars={{ '--up': '-420px', '--drift': '50px', '--grow': 0.6, '--peak': 1 }}
  >
    <At x={x} y={y} sx={k}>
      <circle cy={4} r={34} fill="var(--sr-primary)" opacity={0.12} />
      <path d="M-13 14Q-20 -8 -12 -18Q0 -24 12 -18Q20 -8 13 14Z" fill={mix('primary', 62)} />
      <path d="M-9 14Q-9 0 0 -4Q9 0 9 14Z" fill="var(--sr-primary-hover)" />
    </At>
  </Move>
);

/** a food stall standing on y = 600, 200 wide */
function Stall({ x, word, stripes }: { x: number; word: string; stripes: string }) {
  return (
    <At x={x} y={600}>
      <circle cx={100} cy={-90} r={150} fill="url(#fest-warm)" />
      <path d="M8 -128h184V0H8z" fill={mix('wood-dark', 100)} />
      <path d="M18 -110h164v62H18z" fill={mix('primary', 62, 'wood')} />
      <path d="M18 -110h164v14H18z" fill="var(--sr-focus)" opacity={0.5} />
      {/* the cook and today's plates */}
      <path d="M78 -48q2-26 22-28q20 2 22 28z" fill={mix('surface', 100)} />
      <circle cx={100} cy={-82} r={13} fill="#e8b48c" />
      <path
        d="M95 -81v2M105 -81v2M97 -75q3 3 6 0"
        stroke={mix('wood-dark', 100)}
        strokeWidth={2}
        strokeLinecap="round"
        fill="none"
      />
      <path d="M86 -86q14-12 28 0l-2-6h-24z" fill={mix('noren', 100)} />
      <path d="M30 -52h26v4H30zM144 -52h26v4h-26z" fill="var(--sr-plate-inner)" />
      <path d="M33 -53q10-12 20 0zM147 -53q10-12 20 0z" fill="#ff8a65" />
      <path d="M0 -48h200v14H0z" fill={mix('wood', 100)} />
      <path d="M10 -34h180V0H10z" fill={mix('wood', 62)} />
      <path d="M10 -26h180M10 -12h180" stroke={mix('wood-dark', 100)} strokeWidth={3} />
      <path d="M14 -168h172l26 44H-12z" fill={stripes} />
      <path
        d="M43 -168h28l-6 44H29zM100 -168h28l12 44h-37zM157 -168h29l26 44h-36z"
        fill={mix('text', 80)}
      />
      <path
        d="M-12 -124h224v6q-9 14-18.700 0q-9 14-18.700 0q-9 14-18.700 0q-9 14-18.700 0q-9 14-18.700 0q-9 14-18.700 0q-9 14-18.700 0q-9 14-18.700 0q-9 14-18.700 0q-9 14-18.700 0q-9 14-18.700 0q-9 14-18.300 0z"
        fill={stripes}
      />
      <rect
        x={60}
        y={-196}
        width={80}
        height={30}
        rx={4}
        fill={mix('wood', 100)}
        stroke={mix('primary', 70)}
        strokeWidth={2}
      />
      <text
        x={100}
        y={-174}
        fontSize={20}
        fontWeight={700}
        textAnchor="middle"
        fill="var(--sr-primary)"
      >
        {word}
      </text>
    </At>
  );
}

/** Lantern Festival: stalls by a river of lights. Near the finish the lanterns glow. */
export function LanternScenery() {
  return (
    <>
      <defs>
        <radialGradient id="fest-warm">
          <stop offset="0" stopColor="var(--sr-primary)" stopOpacity="0.4" />
          <stop offset="1" stopColor="var(--sr-primary)" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="fest-river" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={mix('border', 60)} />
          <stop offset="1" stopColor={mix('surface', 90)} />
        </linearGradient>
      </defs>

      <circle cx={708} cy={150} r={90} fill="var(--sr-text)" opacity={0.05} />
      <circle cx={708} cy={150} r={46} fill={mix('primary-hover', 58)} />
      <path
        d="M686 138a10 10 0 1 0 14 12a12 12 0 0 1 -14 -12zM722 166a7 7 0 1 0 8 8a9 9 0 0 1 -8 -8z"
        fill={mix('primary-hover', 46)}
      />

      {FIREWORKS.map(([x, y, k, at, color]) => (
        <At key={x} x={x} y={y} sx={k}>
          <Move kind="burst" s={9} at={at} origin="center">
            <path d={SPARKS} stroke={`var(--sr-${color})`} strokeWidth={4} strokeLinecap="round" />
          </Move>
        </At>
      ))}
      <SkyLantern x={420} y={430} k={0.8} s={26} at={8} />
      <SkyLantern x={540} y={440} k={0.55} s={34} at={21} />
      <SkyLantern x={690} y={420} k={0.7} s={30} at={15} />
      <SkyLantern x={820} y={440} k={0.5} s={38} at={2} />

      <path
        d="M-20 600V430Q120 360 260 420T520 430T760 410T1000 380T1220 430V600Z"
        fill={mix('border', 38)}
      />
      {/* the castle on its hill */}
      <path
        d="M560 440L572 400H584V384L568 386L590 366H596V352L582 354L610 330L638 354L624 352V366H630L652 386L636 384V400H648L660 440Z"
        fill={mix('border', 68)}
      />
      <path
        d="M598 372h7v8h-7zM614 372h7v8h-7zM590 410h8v10h-8zM606 410h8v10h-8zM622 410h8v10h-8z"
        fill={mix('primary', 72)}
      />
      <path
        d="M-20 600V480Q160 430 330 474T660 470T920 460T1220 480V600Z"
        fill={mix('surface-2', 100)}
      />

      {/* a far row of lights, then the river */}
      <path
        d="M200 440Q400 500 600 452T1000 440"
        fill="none"
        stroke={mix('text-muted', 30)}
        strokeWidth={1.5}
      />
      {[250, 310, 370, 430, 490, 550, 660, 720, 780, 840, 900, 950].map((x, i) => (
        <Move key={x} kind="pulse" s={3 + (i % 4)} at={i} vars={{ '--lo': 0.6 }}>
          <ellipse
            cx={x}
            cy={[460, 470, 476, 477, 473, 466, 452, 449, 448, 448, 446, 446][i]}
            rx={5}
            ry={7}
            fill={mix(i % 3 ? 'primary' : 'noren', 80)}
          />
        </Move>
      ))}
      <path d="M-20 526Q300 508 600 522T1220 518V600H-20Z" fill="url(#fest-river)" />
      <Move kind="cross" s={16} vars={{ '--from': '-30px', '--to': '30px', '--turn': 'alternate' }}>
        <path
          d="M260 540h90M420 552h60M560 538h110M730 550h80M850 540h70M300 572h50M640 580h70"
          stroke={mix('primary', 34)}
          strokeWidth={3}
          strokeLinecap="round"
        />
      </Move>
      {[
        [330, 540, 46, 10],
        [520, 556, 38, 26],
        [740, 542, 52, 33],
        [890, 562, 34, 5],
      ].map(([x = 0, y = 0, s = 0, at = 0]) => (
        <Move
          key={x}
          kind="cross"
          s={s}
          at={at}
          vars={{ '--from': '-160px', '--to': '160px', '--turn': 'alternate' }}
        >
          <Move
            kind="bob"
            s={4.5}
            at={at}
            origin="center"
            vars={{ '--amp': '3px', '--deg': '3deg' }}
          >
            <path d={`M${x - 11} ${y + 8}h22l5 26h-32z`} fill="var(--sr-primary)" opacity={0.18} />
            <path d={`M${x - 10} ${y - 16}h20v20h-20z`} fill={mix('primary', 75)} />
            <path d={`M${x - 15} ${y + 4}h30l-4 6h-22z`} fill={mix('wood', 100)} />
          </Move>
        </Move>
      ))}

      <Side at="left">
        <Stall x={6} word="たこ焼" stripes={mix('noren', 92)} />
      </Side>
      <Side at="right">
        <Stall x={994} word="寿司" stripes={mix('noren', 62, 'border')} />
      </Side>

      <Side at="left">
        <path
          d="M-20 60Q150 170 330 96"
          fill="none"
          stroke={mix('text-muted', 50)}
          strokeWidth={2.5}
        />
        <Hung x={40} y={91} k={1.25} dim={100} i={0} />
        <Hung x={112} y={118} k={1} dim={88} i={1} />
        <Hung x={182} y={124} k={0.8} dim={72} i={2} />
        <Hung x={248} y={118} k={0.62} dim={58} i={3} />
      </Side>
      <Side at="right">
        <path
          d="M870 96Q1050 170 1220 60"
          fill="none"
          stroke={mix('text-muted', 50)}
          strokeWidth={2.5}
        />
        <Hung x={1160} y={91} k={1.25} dim={100} i={4} />
        <Hung x={1088} y={118} k={1} dim={88} i={5} />
        <Hung x={1018} y={124} k={0.8} dim={72} i={6} />
        <Hung x={952} y={118} k={0.62} dim={58} i={7} />
      </Side>
    </>
  );
}

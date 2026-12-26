import { At, mix, Move, Side } from './scene';

/** puffs of the plume: [x, y, size] */
const PLUME: ReadonlyArray<readonly [number, number, number]> = [
  [872, 214, 34],
  [892, 200, 42],
  [860, 190, 38],
  [900, 220, 30],
  [880, 180, 46],
  [866, 206, 40],
];

/** drops thrown from the crater: [how far aside, how high, seconds] */
const SPURTS: ReadonlyArray<readonly [number, number, number]> = [
  [-70, -90, 2.6],
  [46, -120, 3.1],
  [84, -70, 2.3],
  [-34, -130, 3.6],
  [20, -80, 2],
];

/** one tongue of flame standing on (0, 0) */
const Flame = ({ s, at }: { s: number; at: number }) => (
  <Move kind="flame" s={s} at={at} origin="bottom center">
    <path d="M0 0Q-15 -10 -9 -26Q-7 -36 1 -48Q3 -36 10 -28Q16 -12 0 0Z" fill="var(--sr-primary)" />
    <path d="M0 0Q-8 -7 -4 -17Q-1 -23 1 -29Q8 -12 0 0Z" fill="var(--sr-focus)" />
  </Move>
);

const Skewer = ({ x, meat }: { x: number; meat: string }) => (
  <>
    <path d={`M${x} 470L${x + 14} 534`} stroke="#d9a066" strokeWidth={3} />
    <path
      d={`M${x - 7} 480l18-4l4 14l-18 4zM${x - 1} 508l18-4l4 14l-18 4z`}
      fill={meat}
      stroke="#5a2410"
      strokeWidth={1.5}
    />
    <path d={`M${x - 3} 495l16-4l2 9l-16 4z`} fill="#7fb050" />
  </>
);

/** a floe of cooled crust on the lava */
const crust = (x: number, y: number, w: number) =>
  `M${x} ${y}l${w * 0.2} -7l${w * 0.45} 2l${w * 0.35} 6l-${w * 0.25} 8l-${w * 0.55} 1z`;

/** Volcano Grill: skewers over the coals below an eruption. Near the finish the lava glows. */
export function VolcanoScenery() {
  return (
    <>
      <defs>
        <radialGradient id="volcano-glow">
          <stop offset="0" stopColor="var(--sr-primary)" stopOpacity="0.5" />
          <stop offset="1" stopColor="var(--sr-primary)" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="volcano-rock" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={mix('belt-slat', 72, 'wood')} />
          <stop offset="0.5" stopColor={mix('wood', 78)} />
          <stop offset="1" stopColor={mix('wood-dark', 70)} />
        </linearGradient>
        <linearGradient id="volcano-lava" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--sr-focus)" />
          <stop offset="0.25" stopColor="var(--sr-primary)" />
          <stop offset="1" stopColor={mix('noren', 80)} />
        </linearGradient>
      </defs>

      <Move kind="pulse" s={9} vars={{ '--lo': 0.6 }}>
        <circle cx={880} cy={230} r={330} fill="url(#volcano-glow)" />
      </Move>
      <path
        d="M-20 600V430L70 350L150 420L250 330L360 440L470 390L560 470L700 430V600Z"
        fill={mix('noren', 20)}
      />
      <path
        d="M-20 600V480L110 420L200 490L320 440L460 530L620 490L760 540L960 520L1220 540V600Z"
        fill={mix('wood', 62)}
      />

      {PLUME.map(([x, y, r], i) => (
        <Move
          key={i}
          kind="rise"
          s={15}
          at={i * 2.5}
          origin="center"
          vars={{
            '--up': '-260px',
            '--drift': `${-60 - (i % 3) * 40}px`,
            '--grow': 2.6,
            '--peak': 0.85,
          }}
        >
          <circle cx={x} cy={y} r={r} fill={mix('border', 68)} />
          <circle cx={x - r * 0.3} cy={y - r * 0.3} r={r * 0.6} fill={mix('border', 92)} />
        </Move>
      ))}

      {SPURTS.map(([aside, up, s], i) => (
        <Move
          key={i}
          kind="spurt"
          s={s}
          at={i * 0.7}
          vars={{ '--aside': `${aside}px`, '--up': `${up}px` }}
        >
          <circle
            cx={880}
            cy={252}
            r={5 - (i % 3)}
            fill={i % 2 ? 'var(--sr-focus)' : 'var(--sr-primary)'}
          />
        </Move>
      ))}

      <path
        d="M520 600Q700 500 790 300L826 240L850 252L880 246L908 254L936 240L972 306Q1050 490 1240 600Z"
        fill="url(#volcano-rock)"
      />
      <path
        d="M936 240L972 306Q1050 490 1240 600H1010Q960 480 930 360Z"
        fill={mix('wood-dark', 88)}
      />
      <path
        d="M780 330l-30 90l24 30l-40 80M700 470l-30 60M1000 380l26 60l-10 40l50 70"
        fill="none"
        stroke={mix('wood-dark', 95)}
        strokeWidth={5}
        strokeLinejoin="round"
      />
      <path d="M826 240L850 252L880 246L908 254L936 240Q880 268 826 240Z" fill="var(--sr-focus)" />
      <path
        d="M852 252Q846 300 862 340T850 430Q836 480 800 548H872Q890 480 882 430T896 340Q894 290 904 254Q880 262 852 252Z"
        fill="url(#volcano-lava)"
        opacity={0.6}
      />
      <path
        d="M922 250Q936 320 966 370T1010 480L1050 552H1076Q1040 480 1010 410T940 246Z"
        fill="url(#volcano-lava)"
        opacity={0.5}
      />
      <g className="scenery-react scenery-dim">
        <path
          d="M864 256Q858 300 872 340T862 430Q850 490 830 548H850Q874 480 870 430T884 340Q880 290 890 256Z"
          fill="var(--sr-focus)"
        />
        <circle cx={880} cy={250} r={90} fill="url(#volcano-glow)" />
      </g>
      {/* hot slugs sliding down the flow */}
      {[0, 1, 2].map((i) => (
        <Move
          key={i}
          kind="cross"
          s={9}
          at={i * 3}
          vars={{ '--from': '0px', '--to': '-34px', '--drop': '290px' }}
        >
          <ellipse cx={872} cy={262} rx={8} ry={15} fill="var(--sr-focus)" opacity={0.55} />
        </Move>
      ))}

      {/* the lava lake */}
      <path d="M-20 546Q200 530 420 542T820 544T1220 536V600H-20Z" fill={mix('noren', 45)} />
      <Move kind="cross" s={18} vars={{ '--from': '-60px', '--to': '60px', '--turn': 'alternate' }}>
        <path
          d={`${crust(210, 566, 120)}${crust(470, 580, 150)}${crust(690, 564, 100)}${crust(900, 582, 130)}`}
          fill={mix('wood-dark', 95)}
          stroke={mix('primary', 55)}
          strokeWidth={2}
        />
      </Move>
      <Move kind="cross" s={11} vars={{ '--from': '50px', '--to': '-50px', '--turn': 'alternate' }}>
        <path
          d={`${crust(330, 592, 130)}${crust(620, 594, 160)}${crust(800, 572, 70)}`}
          fill={mix('wood-dark', 100)}
          stroke={mix('primary', 65)}
          strokeWidth={2}
        />
      </Move>

      <Side at="left">
        {/* the grill */}
        <circle cx={96} cy={520} r={150} fill="url(#volcano-glow)" />
        {[24, 58, 92, 126, 158].map((x, i) => (
          <At key={x} x={x} y={544}>
            <Flame s={0.9 + (i % 3) * 0.25} at={i * 0.3} />
          </At>
        ))}
        <Skewer x={28} meat="#a5552a" />
        <Skewer x={66} meat="#ff8a65" />
        <Skewer x={104} meat="#a5552a" />
        <Skewer x={142} meat="#ff8a65" />
        <Move
          kind="rise"
          s={6}
          origin="center"
          vars={{ '--up': '-120px', '--drift': '18px', '--grow': 1.8, '--peak': 0.4 }}
        >
          <path
            d="M70 466q-12-16 0-32t0-32M118 466q-12-16 0-32t0-32"
            fill="none"
            stroke={mix('text-muted', 60)}
            strokeWidth={6}
            strokeLinecap="round"
          />
        </Move>
        <path d="M-6 534h200l-12 14H6z" fill={mix('text-muted', 40)} />
        <path d="M0 548h188l-14 60H14z" fill={mix('wood', 100)} />
        <path
          d="M14 560h160M20 580h148M60 548v12M120 548v12M90 560v20M44 580v24M136 580v24"
          stroke={mix('wood-dark', 100)}
          strokeWidth={4}
        />
        <Move kind="pulse" s={2.6} vars={{ '--lo': 0.5 }}>
          <path
            d="M10 541h26v5H10zM44 541h34v5H44zM88 541h24v5H88zM120 541h30v5h-30zM158 541h18v5h-18z"
            fill="var(--sr-focus)"
          />
        </Move>
      </Side>
      <Side at="right">
        <path
          d="M1040 600L1086 516L1112 530L1140 470L1172 500L1220 440V600Z"
          fill={mix('wood-dark', 100, 'wood')}
        />
        <path
          d="M1086 516L1112 530L1140 470L1150 520L1124 560ZM1172 500L1220 440V500L1186 540Z"
          fill={mix('wood', 100)}
        />
        <Move kind="pulse" s={4} at={1}>
          <path
            d="M1070 580l24-22l18 10l26-34l20 16l30-28M1138 534l8 32l24 20"
            fill="none"
            stroke="var(--sr-primary)"
            strokeWidth={3.5}
            strokeLinejoin="round"
          />
        </Move>
      </Side>
    </>
  );
}

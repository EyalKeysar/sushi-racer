import { At, mix, Move, Side } from './scene';

/** a row of overlapping wave crests, two crests wider than the picture on each side */
const swell = (y: number) => `M-240 ${y}${'q30 -30 60 0q30 -30 60 0'.repeat(14)}V640H-240Z`;
/** the thin lines a printer cuts inside each crest */
const lines = (y: number) =>
  Array.from({ length: 28 }, (_, i) => `M${-228 + i * 60} ${y + 5}q18 -20 36 0`).join('');

/** a flat bank of printed mist with rounded ends */
const mist = (x: number, y: number, w: number) =>
  `M${x} ${y}h${w}a9 9 0 0 1 0 18h-${w * 0.3}a8 8 0 0 0 0 16h${w * 0.14}a9 9 0 0 1 0 18h-${w * 0.6}a9 9 0 0 1 0-18h${w * 0.1}a8 8 0 0 0 0-16h-${w * 0.34}a9 9 0 0 1 0-18z`;

/** a bent pine: pads of needles on a crooked trunk */
const Pine = () => (
  <>
    <path
      d="M0 0Q-10 -50 14 -84Q34 -110 18 -150"
      fill="none"
      stroke={mix('wood-dark', 80)}
      strokeWidth={11}
      strokeLinecap="round"
    />
    <path
      d="M10 -78Q40 -84 62 -98M16 -112Q-10 -118 -34 -112"
      fill="none"
      stroke={mix('wood-dark', 80)}
      strokeWidth={6}
      strokeLinecap="round"
    />
    <g fill={mix('success', 66, 'noren')} stroke={mix('noren', 75)} strokeWidth={1.5}>
      <path d="M-24 -152q8-26 40-28q36 0 42 28q-40 10-82 0z" />
      <path d="M26 -98q10-22 40-22q32 2 34 24q-40 8-74-2z" />
      <path d="M-74 -108q8-24 36-24q30 2 34 24q-36 8-70 0z" />
    </g>
  </>
);

const BIRD = 'M0 0q10-12 20-2q10-10 20 2q-12-5-19 4q-9-9-21-4z';

/** Edo Woodblock: a snowy peak over a rolling sea. Near the finish the sun rises. */
export function WoodblockScenery() {
  return (
    <>
      <defs>
        <linearGradient id="edo-peak" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={mix('noren', 72)} />
          <stop offset="0.55" stopColor="#b7cdd3" />
          <stop offset="1" stopColor={mix('noren', 6)} />
        </linearGradient>
        <linearGradient id="edo-sun" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={mix('primary', 85)} />
          <stop offset="1" stopColor={mix('primary', 35)} />
        </linearGradient>
        <linearGradient id="edo-curl" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={mix('noren', 88)} />
          <stop offset="1" stopColor={mix('noren', 45)} />
        </linearGradient>
      </defs>

      <circle
        cx={884}
        cy={326}
        r={76}
        fill="url(#edo-sun)"
        className="scenery-react scenery-rise"
      />
      <Move kind="cross" s={95} at={30} vars={{ '--from': '-420px', '--to': '620px' }}>
        <path d={mist(120, 190, 300)} fill={mix('surface', 80)} />
      </Move>

      <path
        d="M300 600Q560 480 690 262L716 276L738 256L764 278L786 262Q900 470 1200 600Z"
        fill="url(#edo-peak)"
      />
      <path
        d="M690 262L716 276L738 256L764 278L786 262Q812 310 838 350L812 340L806 372L780 334L764 392L738 336L716 384L704 336L676 362L672 336L640 346Q668 304 690 262Z"
        fill="var(--sr-surface)"
      />
      <path
        d="M738 256L764 278L786 262Q812 310 838 350L812 340L806 372L780 334L772 352L760 300Z"
        fill={mix('noren', 20, 'surface')}
      />
      <path
        d="M632 400l-40 70M676 410l-20 90M724 420v100M790 410l24 90M842 400l44 70"
        stroke={mix('noren', 45)}
        strokeWidth={2.5}
        fill="none"
      />

      <Move kind="cross" s={70} at={42} vars={{ '--from': '-900px', '--to': '700px' }}>
        <path
          d={mist(620, 420, 340)}
          fill="var(--sr-surface)"
          stroke={mix('noren', 25)}
          strokeWidth={1.5}
        />
      </Move>
      <Move kind="cross" s={34} at={12} vars={{ '--from': '-500px', '--to': '1000px' }}>
        <g fill={mix('text', 65)}>
          {[0, 1, 2, 3, 4].map((i) => (
            <path
              key={i}
              d={BIRD}
              transform={`translate(${330 + Math.abs(i - 2) * -34} ${200 + i * 20}) scale(.7)`}
            />
          ))}
        </g>
      </Move>

      <path
        d="M-20 520Q120 462 260 486T560 510T880 500T1220 470V600H-20Z"
        fill={mix('success', 24)}
      />
      <g fill={mix('success', 40, 'bg')}>
        <path d="M-20 540Q90 480 210 510T420 535V600H-20ZM820 540Q960 490 1080 505T1220 490V600H820Z" />
      </g>

      {/* a sail between the swells */}
      <Move kind="cross" s={22} vars={{ '--from': '-14px', '--to': '14px' }}>
        <Move kind="cross" s={80} at={36} vars={{ '--from': '-420px', '--to': '420px' }}>
          <Move
            kind="bob"
            s={5}
            origin="bottom center"
            vars={{ '--amp': '4px', '--deg': '2.5deg' }}
          >
            <path d="M452 522h96l-16 22h-68z" fill={mix('wood-dark', 72)} />
            <path d="M498 522V438" stroke={mix('wood-dark', 72)} strokeWidth={4} />
            <path
              d="M474 444h50q8 34 0 68h-50q8-34 0-68z"
              fill="var(--sr-surface)"
              stroke={mix('text', 50)}
              strokeWidth={2}
            />
            <circle cx={501} cy={478} r={11} fill={mix('primary', 70)} />
          </Move>
        </Move>
      </Move>

      <Move kind="cross" s={14} vars={{ '--from': '0px', '--to': '120px' }}>
        <path d={swell(538)} fill="#bfd6dc" />
        <path d={lines(546)} fill="none" stroke="var(--sr-surface)" strokeWidth={2} />
      </Move>
      <Move kind="cross" s={9} vars={{ '--from': '120px', '--to': '0px' }}>
        <path d={swell(566)} fill="#a9c8d3" />
        <path d={lines(574)} fill="none" stroke="var(--sr-surface)" strokeWidth={2.5} />
      </Move>

      <Side at="left">
        <path d="M-20 600V452Q60 440 104 486Q150 520 190 600Z" fill={mix('wood', 48)} />
        <path d="M-20 600V482Q50 470 84 510Q110 540 130 600Z" fill={mix('success', 55)} />
        <Move kind="bob" s={8} origin="bottom center" vars={{ '--amp': '0px', '--deg': '1.4deg' }}>
          <At x={62} y={482} sx={1.15}>
            <Pine />
          </At>
        </Move>
        {/* the maker's seal */}
        <rect x={22} y={96} width={40} height={84} rx={4} fill={mix('primary', 82)} />
        <text
          x={42}
          y={130}
          textAnchor="middle"
          fontSize={28}
          fontWeight={700}
          fill="var(--sr-surface)"
        >
          寿
        </text>
        <text
          x={42}
          y={166}
          textAnchor="middle"
          fontSize={28}
          fontWeight={700}
          fill="var(--sr-surface)"
        >
          司
        </text>
      </Side>

      <Side at="right">
        <Move kind="bob" s={6.5} origin="bottom right" vars={{ '--amp': '7px', '--deg': '1.8deg' }}>
          <path
            d="M960 640Q1086 590 1110 480Q1124 384 1046 372Q1088 336 1150 360Q1230 396 1240 470V640Z"
            fill="url(#edo-curl)"
          />
          <path
            d="M1000 630Q1120 580 1134 480Q1140 410 1096 382M1060 630Q1160 580 1168 480Q1170 420 1136 386M1130 630Q1200 570 1204 470"
            fill="none"
            stroke="var(--sr-surface)"
            strokeWidth={5}
            opacity={0.75}
          />
          <path
            d="M1046 372q-20 2-24 18q-14-2-18 12q12-6 18 2q-10 6-6 18q8-12 18-6q-2 14 8 20q0-16 12-14q4 12 16 12q-8-14 4-20q12 8 22 0q-14-6-8-18q18 0 22-12q-34-26-64-12z"
            fill="var(--sr-surface)"
            stroke={mix('noren', 80)}
            strokeWidth={2}
          />
        </Move>
        {[
          [1010, 440, 5],
          [1034, 464, 4],
          [994, 420, 3],
          [1052, 446, 3],
        ].map(([x = 0, y = 0, r = 0], i) => (
          <Move key={x} kind="bob" s={3 + i} at={i} vars={{ '--amp': '9px' }}>
            <circle
              cx={x}
              cy={y}
              r={r}
              fill="var(--sr-surface)"
              stroke={mix('noren', 60)}
              strokeWidth={1.5}
            />
          </Move>
        ))}
      </Side>
    </>
  );
}

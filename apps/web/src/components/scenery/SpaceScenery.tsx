import { At, mix, Move, scatter, Side } from './scene';

const STARS = scatter(42, 90, 1200, 520);
const dots = (from: number, to: number) =>
  STARS.slice(from, to)
    .map(
      ({ x, y, k }) =>
        `M${x} ${y}h${k < 0.8 ? 1.6 : 3}v${k < 0.8 ? 1.6 : 3}h-${k < 0.8 ? 1.6 : 3}z`,
    )
    .join('');

const PORTHOLES = [44, 124, 204, 284, 372, 804, 892, 972, 1052, 1132];

/** a solar wing, 150 long, growing to the right of (0, 0) */
const Wing = () => (
  <>
    <path d="M0 -3h26v6H0z" fill={mix('belt-slat', 90)} />
    <path d="M26 -30h130v60H26z" fill={mix('noren', 72)} stroke={mix('link', 45)} strokeWidth={2} />
    <path
      d="M58.500 -30v60M91 -30v60M123.500 -30v60M26 0h130"
      stroke={mix('link', 45)}
      strokeWidth={2}
    />
    <path d="M26 -30h60l-40 60H26z" fill="var(--sr-link)" opacity={0.14} />
  </>
);

/** a nigiri on a spacewalk */
const Astronaut = () => (
  <>
    <rect x={-24} y={-20} width={16} height={34} rx={5} fill={mix('belt-slat', 90)} />
    <rect x={-20} y={2} width={42} height={18} rx={9} fill="#eef1ff" />
    <path d="M-22 6Q-18 -14 1 -14Q20 -14 24 6Q0 14 -22 6Z" fill="#ff8a65" />
    <path
      d="M-10 -9q3 7 1 15M2 -12q3 8 1 18M14 -9q3 7 1 14"
      stroke="#ffe3d6"
      strokeWidth={2}
      fill="none"
    />
    <circle cx={-5} cy={11} r={2} fill="#12131f" />
    <circle cx={8} cy={11} r={2} fill="#12131f" />
    <circle cx={1} cy={2} r={31} fill="var(--sr-link)" opacity={0.16} />
    <circle cx={1} cy={2} r={31} fill="none" stroke={mix('link', 85)} strokeWidth={2.5} />
    <path
      d="M-20 -10Q-14 -22 -2 -24"
      stroke="#eef1ff"
      strokeWidth={3.5}
      strokeLinecap="round"
      fill="none"
      opacity={0.8}
    />
  </>
);

/** Space Station: a ringed giant seen from the dock. Near the finish the windows light up. */
export function SpaceScenery() {
  return (
    <>
      <defs>
        <radialGradient id="space-nebula">
          <stop offset="0" stopColor="var(--sr-noren)" stopOpacity="0.42" />
          <stop offset="1" stopColor="var(--sr-noren)" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="space-gas">
          <stop offset="0" stopColor="var(--sr-primary)" stopOpacity="0.2" />
          <stop offset="1" stopColor="var(--sr-primary)" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="space-shade" cx="0.3" cy="0.28" r="0.85">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.28" />
          <stop offset="0.45" stopColor="var(--sr-bg)" stopOpacity="0" />
          <stop offset="1" stopColor="var(--sr-bg)" stopOpacity="0.85" />
        </radialGradient>
        <linearGradient id="space-hull" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={mix('belt-slat', 78)} />
          <stop offset="0.25" stopColor={mix('belt', 100)} />
          <stop offset="1" stopColor={mix('belt-edge', 100)} />
        </linearGradient>
        <clipPath id="space-disc">
          <circle r={88} />
        </clipPath>
      </defs>

      <Move kind="pulse" s={19} vars={{ '--lo': 0.55 }}>
        <ellipse
          cx={330}
          cy={260}
          rx={420}
          ry={200}
          fill="url(#space-nebula)"
          transform="rotate(-18 330 260)"
        />
      </Move>
      <Move kind="pulse" s={27} at={12} vars={{ '--lo': 0.5 }}>
        <ellipse
          cx={780}
          cy={380}
          rx={460}
          ry={170}
          fill="url(#space-gas)"
          transform="rotate(14 780 380)"
        />
      </Move>
      <Move kind="cross" s={60} vars={{ '--from': '-12px', '--to': '12px', '--turn': 'alternate' }}>
        <path d={dots(0, 60)} fill={mix('text', 55)} />
      </Move>
      <Move kind="cross" s={34} vars={{ '--from': '-26px', '--to': '26px', '--turn': 'alternate' }}>
        <path d={dots(60, 90)} fill={mix('text', 85)} />
      </Move>
      {/* now and then, a falling star */}
      <Move kind="meteor" s={11} at={7}>
        <path d="M420 120l120 -44l-116 50z" fill="var(--sr-text)" />
      </Move>
      <Move kind="meteor" s={17} at={3}>
        <path d="M760 220l90 -33l-87 38z" fill="var(--sr-link)" />
      </Move>

      {/* a small blue world */}
      <circle cx={560} cy={330} r={26} fill={mix('primary', 45)} />
      <path
        d="M544 318q12-8 20 0t18 2q-4 10-16 8t-22-10zM548 342q10-4 16 2t10 6q-16 6-26-8z"
        fill={mix('success', 55)}
      />
      <circle cx={560} cy={330} r={26} fill="url(#space-shade)" />

      <Side at="right">
        <Move kind="bob" s={24} vars={{ '--amp': '7px' }}>
          <At x={1040} y={230}>
            <g transform="rotate(-16)">
              <path
                d="M-168 0A168 34 0 0 1 168 0"
                fill="none"
                stroke={mix('link', 36)}
                strokeWidth={12}
              />
              <path
                d="M-140 0A140 26 0 0 1 140 0"
                fill="none"
                stroke={mix('text-muted', 34)}
                strokeWidth={6}
              />
              <circle r={88} fill={mix('noren', 95)} />
              <g clipPath="url(#space-disc)">
                <Move kind="cross" s={28} vars={{ '--from': '-90px', '--to': '0px' }}>
                  <path
                    d={`M-90 -52${'q22.500 -10 45 0t45 0'.repeat(4)}v20${'q-22.500 -10 -45 0t-45 0'.repeat(4)}z`}
                    fill={mix('primary', 55, 'noren')}
                    opacity={0.6}
                  />
                  <path
                    d={`M-90 -4${'q22.500 9 45 0t45 0'.repeat(4)}v13${'q-22.500 9 -45 0t-45 0'.repeat(4)}z`}
                    fill={mix('link', 40, 'noren')}
                    opacity={0.6}
                  />
                  <path
                    d={`M-90 38${'q22.500 -8 45 0t45 0'.repeat(4)}v18h-360z`}
                    fill={mix('wood-dark', 50, 'noren')}
                  />
                </Move>
              </g>
              <circle r={88} fill="url(#space-shade)" />
              <path
                d="M-168 0A168 34 0 0 0 168 0"
                fill="none"
                stroke={mix('link', 66)}
                strokeWidth={12}
              />
              <path
                d="M-140 0A140 26 0 0 0 140 0"
                fill="none"
                stroke={mix('text-muted', 62)}
                strokeWidth={6}
              />
            </g>
          </At>
        </Move>
        <Move
          kind="cross"
          s={40}
          vars={{ '--from': '-34px', '--to': '34px', '--turn': 'alternate' }}
        >
          <circle cx={1106} cy={372} r={15} fill={mix('text-muted', 62)} />
          <circle cx={1106} cy={372} r={15} fill="url(#space-shade)" />
        </Move>
      </Side>

      <Side at="left">
        <Move kind="bob" s={16} origin="center" vars={{ '--amp': '9px', '--deg': '2deg' }}>
          <At x={140} y={212} sx={0.8}>
            <g transform="rotate(-10)">
              <At x={34} y={0}>
                <Wing />
              </At>
              <At x={-34} y={0} sx={-1} sy={1}>
                <Wing />
              </At>
              <rect
                x={-36}
                y={-46}
                width={72}
                height={92}
                rx={16}
                fill="url(#space-hull)"
                stroke={mix('belt-slat', 95)}
                strokeWidth={2}
              />
              <circle cy={-14} r={15} fill={mix('focus', 60)} />
              <path d="M0 -46v-24M-12 -70h24" stroke={mix('belt-slat', 95)} strokeWidth={4} />
              <path d="M-24 18h48M-24 30h48" stroke={mix('text-muted', 40)} strokeWidth={3} />
              <Move kind="blink" s={2.2}>
                <circle cy={-74} r={5} fill="var(--sr-error)" />
              </Move>
            </g>
          </At>
        </Move>
        <Move kind="bob" s={11} at={4} origin="center" vars={{ '--amp': '16px', '--deg': '9deg' }}>
          <path
            d="M66 440Q20 470 40 530"
            fill="none"
            stroke={mix('text-muted', 60)}
            strokeWidth={2.5}
          />
          <At x={86} y={430}>
            <Astronaut />
          </At>
        </Move>
      </Side>

      {/* the dock */}
      <path d="M-20 536H430L470 552H730L770 536H1220V600H-20Z" fill="url(#space-hull)" />
      <path
        d="M-20 536H430L470 552H730L770 536H1220"
        fill="none"
        stroke={mix('text-muted', 60)}
        strokeWidth={2}
      />
      <path
        d="M84 540v60M164 540v60M244 540v60M328 540v60M848 540v60M932 540v60M1012 540v60M1092 540v60"
        stroke={mix('belt-edge', 100)}
        strokeWidth={3}
      />
      {PORTHOLES.map((x) => (
        <circle
          key={x}
          cx={x}
          cy={571}
          r={19}
          fill={mix('belt-edge', 100)}
          stroke={mix('belt-slat', 100)}
          strokeWidth={4}
        />
      ))}
      <g fill="var(--sr-focus)" className="scenery-react scenery-dim">
        {PORTHOLES.map((x) => (
          <circle key={x} cx={x} cy={571} r={14} />
        ))}
      </g>
      <path
        d={PORTHOLES.map(
          (x) => `M${x - 9} 576q0-10 9-10t9 10zM${x - 8} 577h16v2q0 3-3 3h-10q-3 0-3-3z`,
        ).join('')}
        fill={mix('belt-edge', 100)}
      />
      <Move kind="swing" s={14} origin="bottom center" vars={{ '--deg': '14deg' }}>
        <path d="M1008 536v-34" stroke={mix('belt-slat', 100)} strokeWidth={6} />
        <path d="M978 474q4 34 42 34q12 0 20-8z" fill={mix('text-muted', 62)} />
        <path d="M1010 488l16-20" stroke={mix('text-muted', 62)} strokeWidth={3} />
      </Move>
      {[250, 420, 780, 940].map((x, i) => (
        <Move key={x} kind="blink" s={3} at={i * 0.75}>
          <circle cx={x} cy={536} r={3.5} fill={i % 2 ? 'var(--sr-correct)' : 'var(--sr-error)'} />
        </Move>
      ))}
    </>
  );
}

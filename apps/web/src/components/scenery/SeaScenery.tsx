import { At, mix, Move, Side } from './scene';

/** a fish facing right, its nose at (30, 0) */
function Fish({
  body,
  fin,
  stripe,
  s = 1.1,
}: {
  body: string;
  fin: string;
  stripe?: string;
  s?: number;
}) {
  return (
    <>
      <Move kind="swing" s={s / 2} origin="right center" vars={{ '--deg': '14deg' }}>
        <path d="M-22 0L-44 -15Q-37 0 -44 15Z" fill={fin} />
      </Move>
      <path d="M-8 -13Q2 -26 14 -12ZM-4 13Q2 22 10 12Z" fill={fin} />
      <path d="M-26 0Q0 -26 30 0Q0 26 -26 0Z" fill={body} />
      {stripe && (
        <path
          d="M-6 -12.500Q-1 0 -6 12.500L-13 9.500Q-9 0 -13 -9.500ZM11 -10Q15 0 11 10L6 11.500Q9 0 6 -11.500Z"
          fill={stripe}
        />
      )}
      <circle cx={19} cy={-3} r={3} fill="#eaffff" />
      <circle cx={20} cy={-3} r={1.6} fill="#04202c" />
    </>
  );
}

/** a strand of kelp: a stem with leaves, `n` leaves tall */
function Kelp({ x, n, tint, s, at }: Record<'x' | 'n' | 'tint' | 's' | 'at', number>) {
  const leaves = Array.from(
    { length: n },
    (_, i) =>
      `M0 ${-i * 24}q${i % 2 ? 34 : -34} -8 ${i % 2 ? 40 : -40} -34q${i % 2 ? -34 : 34} 4 ${i % 2 ? -40 : 40} 34z`,
  );
  return (
    <At x={x} y={610}>
      <Move kind="swing" s={s} at={at} origin="bottom center" vars={{ '--deg': '5deg' }}>
        <path d={`M0 0V${-n * 24}`} stroke={mix('success', tint - 10)} strokeWidth={5} />
        <path d={leaves.join('')} fill={mix('success', tint)} />
        <path
          d={leaves.filter((_, i) => i % 2).join('')}
          fill={mix('correct', tint - 12)}
          opacity={0.55}
        />
      </Move>
    </At>
  );
}

function Jelly({ x, y, k, s, at }: Record<'x' | 'y' | 'k' | 's' | 'at', number>) {
  return (
    <Move kind="bob" s={s * 3} at={at} vars={{ '--amp': '26px' }}>
      <At x={x} y={y} sx={k}>
        <circle r={54} fill="var(--sr-link)" opacity={0.08} />
        <Move kind="jelly" s={s} at={at} origin="top center">
          <path
            d="M-20 6q-8 30 2 60M-8 8q6 34 -4 74M6 8q-8 34 4 70M19 6q8 28 -4 56"
            fill="none"
            stroke={mix('link', 42)}
            strokeWidth={3}
            strokeLinecap="round"
          />
          <path
            d="M-32 8Q-34 -34 0 -36Q34 -34 32 8Q24 0 16 8Q8 0 0 8Q-8 0 -16 8Q-24 0 -32 8Z"
            fill={mix('link', 45)}
          />
          <path
            d="M-20 -6Q-18 -26 0 -27"
            fill="none"
            stroke={mix('text', 70)}
            strokeWidth={4}
            strokeLinecap="round"
            opacity={0.7}
          />
        </Move>
      </At>
    </Move>
  );
}

/** branching coral, growing up from (0, 0) */
const CORAL =
  'M0 0V-52M0 -18Q-26 -22 -28 -56M0 -28Q26 -30 28 -70M-28 -42Q-44 -46 -44 -66M28 -50Q44 -54 46 -80M0 -46Q-10 -60 -8 -80';

/** Deep Sea: a sunken gate on the reef. Near the finish the fish gather. */
export function SeaScenery() {
  return (
    <>
      <defs>
        <linearGradient id="sea-ray" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--sr-link)" stopOpacity="0" />
          <stop offset="0.3" stopColor="var(--sr-link)" stopOpacity="0.2" />
          <stop offset="1" stopColor="var(--sr-link)" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="sea-sand" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={mix('belt-slat', 62)} />
          <stop offset="1" stopColor={mix('belt-slat', 25)} />
        </linearGradient>
      </defs>
      {[
        [180, 90, 11],
        [420, 60, 15],
        [640, 120, 13],
        [900, 80, 17],
      ].map(([x = 0, w = 0, s = 0], i) => (
        <Move key={x} kind="pulse" s={s} at={i * 3} vars={{ '--lo': 0.25 }}>
          <path d={`M${x} -260h${w}l${w * 0.7} 780h-${w * 2.6}z`} fill="url(#sea-ray)" />
        </Move>
      ))}

      {/* a whale far off */}
      <Move kind="cross" s={75} at={30} vars={{ '--from': '900px', '--to': '-1100px' }}>
        <Move kind="bob" s={12} origin="center" vars={{ '--amp': '10px', '--deg': '2deg' }}>
          <path
            d="M470 250Q500 206 590 204Q700 206 772 250Q800 244 822 218Q832 240 820 256Q840 262 846 284Q812 288 780 270Q700 316 580 300Q490 292 470 250Z"
            fill={mix('noren', 32)}
          />
          <path
            d="M474 262Q540 300 640 303Q540 312 490 288ZM560 292Q570 330 610 340Q606 310 596 296Z"
            fill={mix('noren', 48)}
          />
          <circle cx={512} cy={246} r={3.5} fill="var(--sr-bg)" />
        </Move>
      </Move>

      <path
        d="M-20 600V470Q60 430 130 476T270 500T420 480T560 520T720 500T860 520T1000 470T1120 480T1220 440V600Z"
        fill={mix('noren', 20)}
      />
      {/* the sunken gate */}
      <g fill={mix('primary', 26, 'belt')}>
        <path d="M520 372Q600 392 680 372L684 390Q600 408 516 390ZM532 420h136v11H532zM548 394h15l-5 176h-15zM637 394h15l5 176h-15zM593 396h14v26h-14z" />
      </g>
      <path
        d="M548 470q12 8 14 0l-2 44q-8 6-14 0zM640 500q8 8 16 0l1 30q-8 6-16 0z"
        fill={mix('success', 38)}
      />

      <Move kind="cross" s={30} at={8} vars={{ '--from': '-620px', '--to': '1000px' }}>
        <g fill={mix('link', 42)}>
          {[
            [0, 0],
            [34, -16],
            [40, 14],
            [74, -4],
            [78, 26],
            [108, -22],
            [114, 8],
            [146, -6],
          ].map(([x, y]) => (
            <path
              key={x}
              d="M0 0Q11 -8 22 0Q11 8 0 0L-8 -6V6Z"
              transform={`translate(${300 + (x ?? 0)} ${330 + (y ?? 0)})`}
            />
          ))}
        </g>
      </Move>

      <path d="M-20 552Q160 526 340 550T700 548T1000 540T1220 556V600H-20Z" fill="url(#sea-sand)" />
      <path
        d="M250 574q30-8 60 0t60 0M690 580q30-8 60 0t60 0M470 590q20-6 40 0t40 0"
        fill="none"
        stroke={mix('link', 28)}
        strokeWidth={3}
        strokeLinecap="round"
      />

      <Side at="left">
        <Kelp x={26} n={12} tint={50} s={8} at={0} />
        <Kelp x={128} n={8} tint={42} s={6.5} at={2} />
        <path
          d="M-20 600V540Q40 500 96 540Q150 556 176 600Z"
          fill={mix('belt-edge', 100, 'belt')}
        />
        <Kelp x={74} n={9} tint={66} s={5.5} at={4} />
        <At x={168} y={594}>
          <path
            d={CORAL}
            fill="none"
            stroke={mix('error', 62)}
            strokeWidth={10}
            strokeLinecap="round"
          />
        </At>
        <path d="M208 598q0-30 26-34q30 4 30 34z" fill={mix('primary', 48)} />
        <path
          d="M218 594q2-18 10-22M236 594v-24M252 594q-2-16-8-22"
          stroke={mix('primary', 26)}
          strokeWidth={3}
          fill="none"
        />
        <Jelly x={76} y={190} k={0.95} s={3.4} at={1} />
        <g className="scenery-react scenery-gather-right">
          <Move kind="cross" s={19} at={6} vars={{ '--from': '-220px', '--to': '260px' }}>
            <At x={150} y={462}>
              <Fish body="#ff9f55" fin="#e0762f" stripe="#eaffff" />
            </At>
          </Move>
        </g>
      </Side>

      <Side at="right">
        <Kelp x={1176} n={13} tint={50} s={7.5} at={1} />
        <Kelp x={1078} n={8} tint={42} s={6} at={3} />
        <path
          d="M1024 600Q1060 530 1120 536Q1180 500 1220 530V600Z"
          fill={mix('belt-edge', 100, 'belt')}
        />
        <Kelp x={1130} n={10} tint={66} s={5.2} at={5} />
        <At x={1040} y={596} sx={1.05}>
          <path
            d={CORAL}
            fill="none"
            stroke={mix('noren', 85)}
            strokeWidth={9}
            strokeLinecap="round"
          />
        </At>
        {/* a clam that shows its pearl */}
        <path d="M940 584q30-34 60 0q-8 14-30 14t-30-14z" fill={mix('plate-inner', 40)} />
        <Move kind="pulse" s={4}>
          <circle cx={970} cy={574} r={8} fill="var(--sr-plate-inner)" />
        </Move>
        <Move kind="swing" s={9} origin="bottom center" vars={{ '--deg': '4deg' }}>
          <path
            d="M938 582q2-38 32-40q30 2 32 40q-8-8-11 0q-8-9-11 0q-10-9-20 0q-4-9-11 0q-4-8-11 0z"
            fill={mix('plate-inner', 52)}
          />
        </Move>
        <Jelly x={1130} y={250} k={0.75} s={2.8} at={5} />
        <g className="scenery-react scenery-gather-left">
          <Move kind="cross" s={24} at={13} vars={{ '--from': '260px', '--to': '-420px' }}>
            <At x={1060} y={452} sx={-0.85}>
              <Fish body={mix('noren', 95)} fin="#ffd166" stripe="#ffd166" s={0.9} />
            </At>
          </Move>
          <Move kind="cross" s={31} at={4} vars={{ '--from': '200px', '--to': '-360px' }}>
            <At x={1110} y={372} sx={-0.6}>
              <Fish body={mix('link', 62)} fin={mix('noren', 90)} s={0.7} />
            </At>
          </Move>
        </g>
      </Side>
    </>
  );
}

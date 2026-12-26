import { At, mix, Move, Side } from './scene';

/** a snowy cedar standing on (0, 0), 1 = 130 tall */
const Cedar = ({ tint }: { tint: number }) => (
  <>
    <path d="M-5 0h10v-20H-5z" fill={mix('wood-dark', tint)} />
    <path
      d="M0 -130L18 -92H10L30 -56H18L42 -14H-42L-18 -56H-30L-10 -92H-18Z"
      fill={mix('correct', tint, 'belt')}
    />
    <path d="M0 -130L18 -92H10L30 -56H18L42 -14H8Z" fill={mix('text', 40)} opacity={0.22} />
    <path
      d="M0 -130L12 -105Q4 -110 0 -102Q-5 -110 -12 -105ZM-10 -92L-18 -92L-8 -112Q-6 -98 4 -96Q-4 -90 -10 -92ZM-18 -56H-30L-14 -84Q-12 -66 4 -62Q-8 -54 -18 -56ZM-42 -14L-26 -44Q-22 -26 -4 -22Q-22 -14 -42 -14ZM14 -70L30 -56H12ZM22 -32L42 -14H16Z"
      fill="var(--sr-surface)"
      opacity={0.92}
    />
  </>
);

const Rock = ({ x, y, k = 1 }: { x: number; y: number; k?: number }) => (
  <At x={x} y={y} sx={k}>
    <path d="M-34 14Q-40 -10 -16 -20Q8 -30 28 -14Q42 0 34 14Z" fill={mix('belt-edge', 78)} />
    <path d="M-34 14Q-20 4 0 8T34 14Z" fill={mix('text', 55)} opacity={0.4} />
    <path
      d="M-32 -4Q-28 -18 -14 -21Q8 -30 28 -14Q34 -8 34 -2Q22 -10 10 -4T-14 -6T-32 -4Z"
      fill="var(--sr-surface)"
    />
  </At>
);

/** steam: soft puffs that swell as they rise */
const Steam = ({ spots }: { spots: ReadonlyArray<readonly [number, number]> }) => (
  <>
    {spots.map(([x, y], i) => (
      <Move
        key={x}
        kind="rise"
        s={8 + (i % 3) * 2.5}
        at={i * 2.7}
        origin="center"
        vars={{
          '--up': '-170px',
          '--drift': i % 2 ? '26px' : '-20px',
          '--grow': 2.4,
          '--peak': 0.75,
        }}
      >
        <path
          d={`M${x - 34} ${y}q-6-22 16-24q8-20 28-10q22-6 22 14q14 8 2 20z`}
          fill="var(--sr-surface)"
          opacity={0.75}
        />
      </Move>
    ))}
  </>
);

/** a snow monkey up to the shoulders in hot water */
const Monkey = () => (
  <>
    <path d="M-30 30Q-34 0 -16 -4H16Q34 0 30 30Z" fill="#a08672" />
    <circle cy={-16} r={23} fill="#b49a84" />
    <circle cx={-22} cy={-15} r={7} fill="#d98f80" />
    <circle cx={22} cy={-15} r={7} fill="#d98f80" />
    <path d="M0 -29Q18 -34 17 -14Q15 3 0 3Q-15 3 -17 -14Q-18 -34 0 -29Z" fill="#e8a493" />
    <path
      d="M-11 -15q4-4 8 0M3 -15q4-4 8 0M-5 -5q5 4 10 0"
      fill="none"
      stroke="#4a3630"
      strokeWidth={2}
      strokeLinecap="round"
    />
    <path
      d="M-15 -38h30q4 0 3 5l-1 4h-34l-1-4q-1-5 3-5z"
      fill="#fdfdfd"
      stroke="#a9bfcd"
      strokeWidth={1.5}
    />
    <path d="M-15 -33h30" stroke="var(--sr-primary)" strokeWidth={2} />
  </>
);

const Ripples = ({ x, y, w }: Record<'x' | 'y' | 'w', number>) => (
  <>
    {[0, 1, 2].map((i) => (
      <Move key={i} kind="ripple" s={6} at={i * 2} origin="center">
        <ellipse
          cx={x}
          cy={y}
          rx={w}
          ry={w * 0.2}
          fill="none"
          stroke="var(--sr-surface)"
          strokeWidth={2.5}
        />
      </Move>
    ))}
  </>
);

/** Winter Onsen: a steaming spring below the peaks. Near the finish the steam thickens. */
export function OnsenScenery() {
  return (
    <>
      <defs>
        <linearGradient id="onsen-peak" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={mix('belt', 78)} />
          <stop offset="1" stopColor={mix('belt', 10)} />
        </linearGradient>
        <linearGradient id="onsen-water" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={mix('link', 28)} />
          <stop offset="1" stopColor={mix('link', 52)} />
        </linearGradient>
        <radialGradient id="onsen-warm">
          <stop offset="0" stopColor="#ffc46b" stopOpacity="0.75" />
          <stop offset="1" stopColor="#ffc46b" stopOpacity="0" />
        </radialGradient>
      </defs>

      <path
        d="M-40 600L70 372L250 430L380 250L520 420L640 330L800 470L960 270L1080 390L1240 300V600Z"
        fill={mix('border', 34)}
      />
      <path d="M160 600L400 300Q420 270 436 262Q452 270 470 296L700 600Z" fill="url(#onsen-peak)" />
      <path
        d="M436 262Q452 270 470 296L560 416L528 402L520 436L486 384L470 430L446 372Z"
        fill={mix('belt-edge', 28)}
      />
      <path
        d="M436 262Q420 270 400 300L322 398L356 386L366 416L396 372L414 410L446 372L436 330Z"
        fill="var(--sr-surface)"
      />
      <path d="M700 600L910 330Q930 308 950 332L1160 600Z" fill="url(#onsen-peak)" opacity={0.85} />
      <path
        d="M930 316L950 332L1022 424L990 412L976 440L948 392L930 420L908 384L880 408L874 378L910 330Z"
        fill="var(--sr-surface)"
      />

      <Move
        kind="cross"
        s={80}
        at={25}
        vars={{ '--from': '-300px', '--to': '420px', '--turn': 'alternate' }}
      >
        <path
          d="M80 440q40-24 90-10q50-26 110 0q60-14 90 10q-140 20-290 0zM660 470q40-24 90-10q50-26 110 0q60-14 90 10q-140 20-290 0z"
          fill="var(--sr-surface)"
          opacity={0.75}
        />
      </Move>

      {[270, 318, 352, 402, 452, 700, 748, 792, 838, 878].map((x, i) => (
        <At key={x} x={x} y={522 + (i % 3) * 4} sx={0.52 + (i % 3) * 0.1}>
          <Cedar tint={32} />
        </At>
      ))}
      <path
        d="M-20 530Q160 496 330 516T660 520T960 512T1220 520V600H-20Z"
        fill={mix('surface', 80)}
      />
      <path d="M-20 556Q200 532 420 550T800 552T1220 548V600H-20Z" fill="var(--sr-surface)" />

      <Side at="left">
        {/* the bath house */}
        <circle cx={92} cy={440} r={130} fill="url(#onsen-warm)" />
        <path d="M-20 412h196v112H-20z" fill={mix('wood', 85)} />
        <path d="M4 430h40v58H4zM60 430h40v58H60zM116 430h40v58h-40z" fill="#ffd489" />
        <path
          d="M24 430v58M80 430v58M136 430v58M4 459h40M60 459h40M116 459h40"
          stroke={mix('wood-dark', 95)}
          strokeWidth={3}
        />
        <path d="M-20 412h196M-20 500h196" stroke={mix('wood-dark', 95)} strokeWidth={6} />
        <path d="M-20 350H140L212 412Q198 422 180 416H-20Z" fill={mix('wood-dark', 88)} />
        <path
          d="M-20 326H122Q142 330 206 392Q212 408 198 406Q188 396 176 402Q160 392 146 398Q122 386 100 394T40 392T-20 396Z"
          fill="var(--sr-surface)"
          stroke={mix('belt', 60)}
          strokeWidth={2}
        />
        <path
          d="M-20 376Q60 366 128 376Q170 380 206 392Q212 408 198 406Q188 396 176 402Q160 392 146 398Q122 386 100 394T40 392T-20 396Z"
          fill={mix('belt', 30, 'surface')}
        />
        <Steam
          spots={[
            [60, 330],
            [100, 326],
          ]}
        />
        <At x={226} y={536} sx={1.05}>
          <Cedar tint={58} />
        </At>
        {/* the spout fills, tips and knocks */}
        <path
          d="M268 594V494M268 506L300 494"
          fill="none"
          stroke={mix('correct', 50, 'wood')}
          strokeWidth={9}
          strokeLinecap="round"
        />
        <path d="M296 500q6 20 2 44" fill="none" stroke={mix('link', 45)} strokeWidth={4} />
        <path d="M250 594v-42" stroke={mix('wood-dark', 80)} strokeWidth={7} />
        <Move kind="tip" s={7} origin="50% center">
          <path d="M196 562L300 540L303 553L200 576Z" fill={mix('correct', 58, 'wood')} />
          <path d="M228 555l3 13M262 548l3 13" stroke={mix('text', 50)} strokeWidth={2} />
        </Move>
        <Rock x={172} y={586} k={1.1} />
      </Side>

      <Side at="right">
        <At x={1172} y={520} sx={1.5}>
          <Cedar tint={62} />
        </At>
        <At x={1096} y={516} sx={1.05}>
          <Cedar tint={50} />
        </At>
        <ellipse cx={1050} cy={566} rx={172} ry={36} fill="url(#onsen-water)" />
        <path
          d="M900 552Q1050 528 1200 552"
          fill="none"
          stroke="var(--sr-surface)"
          strokeWidth={3}
          opacity={0.7}
        />
        <Ripples x={1066} y={572} w={84} />
        {[
          [930, 544],
          [985, 532],
          [1050, 528],
          [1122, 532],
          [1190, 546],
        ].map(([x = 0, y = 0], i) => (
          <Rock key={x} x={x} y={y} k={0.7 + (i % 2) * 0.2} />
        ))}
        <Move kind="bob" s={6} vars={{ '--amp': '3px' }}>
          <At x={1066} y={550}>
            <Monkey />
          </At>
        </Move>
        <ellipse cx={1066} cy={584} rx={46} ry={8} fill={mix('link', 46)} />
        <Rock x={894} y={578} k={1.1} />
        {/* a stone lantern */}
        <circle cx={940} cy={482} r={54} fill="url(#onsen-warm)" />
        <path
          d="M932 540v-36h16v36zM920 504v-7h40v7zM926 497v-24h28v24zM916 473q14-12 24-14q10 2 24 14z"
          fill={mix('belt-edge', 85)}
        />
        <path d="M933 477h14v17h-14z" fill="#ffd489" />
        <path
          d="M914 472q14-14 26-15q12 1 26 15q-8-4-14 0q-6-5-12 0q-6-5-12 0q-6-4-14 0z"
          fill="var(--sr-surface)"
        />
      </Side>

      <Side at="right">
        <Steam
          spots={[
            [960, 556],
            [1010, 548],
            [1100, 552],
            [1160, 556],
          ]}
        />
        <g className="scenery-react scenery-appear">
          <Steam
            spots={[
              [985, 540],
              [1040, 545],
              [1130, 540],
            ]}
          />
        </g>
      </Side>
    </>
  );
}

import { At, mix, Move, scatter, Side } from './scene';

/** one maple leaf around (0, 0), about 20 wide */
const LEAF =
  'M0 10L-1 4L-8 6L-6 1L-11 -2L-6 -4L-7 -9L-2 -6L0 -12L2 -6L7 -9L6 -4L11 -2L6 1L8 6L1 4Z';

/** a clump of foliage: a soft mass with leaves on it */
function Clump({ x, y, r, seed, tint }: Record<'x' | 'y' | 'r' | 'seed' | 'tint', number>) {
  return (
    <At x={x} y={y} sx={r / 60}>
      <path
        d="M-58 10Q-66 -18 -40 -28Q-34 -56 -4 -52Q24 -64 40 -36Q66 -28 60 2Q62 30 34 34Q14 52 -10 38Q-46 46 -58 10Z"
        fill={mix('primary', tint)}
      />
      <path
        d="M-40 -28Q-34 -56 -4 -52Q24 -64 40 -36Q10 -44 -6 -26Q-26 -34 -40 -28Z"
        fill={mix('warning-bg', 45, 'primary')}
        opacity={0.6}
      />
      {scatter(seed, 11, 100, 74).map((leaf, i) => (
        <path
          key={i}
          d={LEAF}
          transform={`translate(${leaf.x - 50} ${leaf.y - 42}) rotate(${Math.round(leaf.k * 360)}) scale(${(0.7 + leaf.k * 0.5).toFixed(2)})`}
          fill={i % 3 ? mix('error', tint, 'primary') : mix('warning-bg', 60, 'primary')}
          opacity={0.75}
        />
      ))}
    </At>
  );
}

/** one storey of the pagoda, its roof edge at y, `w` wide */
const Storey = ({ y, w }: { y: number; w: number }) => (
  <At x={122} y={y}>
    <path d={`M${-w / 2 + 16} 0h${w - 32}v56h${-(w - 32)}z`} fill={mix('noren', 62)} />
    <path d={`M${-w / 2 + 24} 14h${w - 48}v24h${-(w - 48)}z`} fill={mix('surface', 90)} />
    <path
      d={
        [-0.25, 0, 0.25].map((p) => `M${p * (w - 48)} 14v24`).join('') +
        `M${-w / 2 + 24} 26h${w - 48}`
      }
      stroke={mix('wood-dark', 72)}
      strokeWidth={2.5}
    />
    <path
      d={`M${-w / 2 + 6} 44h${w - 12}M${-w / 2 + 6} 52h${w - 12}`}
      stroke={mix('noren', 80)}
      strokeWidth={3}
    />
    <path
      d={`M${-w / 2 - 22} -2Q${-w / 2} 0 ${-w / 2 + 20} -26H${w / 2 - 20}Q${w / 2} 0 ${w / 2 + 22} -2L${w / 2 + 6} 8H${-w / 2 - 6}Z`}
      fill={mix('wood-dark', 74)}
    />
    <path
      d={`M${-w / 2 + 20} -26H${w / 2 - 20}Q${w / 2 - 8} -12 ${w / 2} -7H${-w / 2}Q${-w / 2 + 8} -12 ${-w / 2 + 20} -26Z`}
      fill={mix('wood', 62)}
    />
  </At>
);

/** Autumn Temple: a pagoda, a red bridge and a maple. Near the finish the maple flares. */
export function TempleScenery() {
  return (
    <>
      <defs>
        <radialGradient id="temple-sun">
          <stop offset="0" stopColor="var(--sr-warning-bg)" />
          <stop offset="0.35" stopColor="var(--sr-warning-bg)" stopOpacity="0.8" />
          <stop offset="1" stopColor="var(--sr-warning-bg)" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="temple-mist" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={mix('primary', 30)} />
          <stop offset="1" stopColor="var(--sr-bg)" />
        </linearGradient>
      </defs>

      <circle cx={600} cy={250} r={210} fill="url(#temple-sun)" />
      <path
        d="M-20 600V400Q120 330 240 380T470 340T700 390T900 320T1220 400V600Z"
        fill={mix('border', 38)}
      />
      <Move
        kind="cross"
        s={64}
        at={20}
        vars={{ '--from': '-160px', '--to': '160px', '--turn': 'alternate' }}
      >
        <path
          d="M200 420q60-26 130-8q70-26 150 0q80-16 130 8q-210 26-410 0zM700 440q60-26 130-8q70-26 150 0q80-16 130 8q-210 26-410 0z"
          fill="var(--sr-surface)"
          opacity={0.75}
        />
      </Move>
      <path
        d="M-20 600V470Q100 410 260 450T520 430T760 470T980 410T1220 460V600Z"
        fill="url(#temple-mist)"
      />
      <g fill={mix('primary', 32)}>
        {[230, 268, 300, 344, 392, 700, 742, 790, 836, 880].map((x, i) => (
          <ellipse
            key={x}
            cx={x}
            cy={486 - (i % 3) * 7}
            rx={26}
            ry={20 + (i % 2) * 6}
            fill={i % 3 ? undefined : mix('warning-bg', 90)}
          />
        ))}
      </g>
      <Move kind="cross" s={28} at={9} vars={{ '--from': '700px', '--to': '-900px' }}>
        <path
          d="M600 190q8-9 16-1q8-8 16 1q-9-4-15 3q-7-7-17-3zM634 208q8-9 16-1q8-8 16 1q-9-4-15 3q-7-7-17-3zM580 216q8-9 16-1q8-8 16 1q-9-4-15 3q-7-7-17-3z"
          fill={mix('text', 60)}
        />
      </Move>

      <path d="M-20 530Q160 500 380 516T800 512T1220 506V600H-20Z" fill={mix('border', 60)} />
      {/* the stream under the bridge */}
      <path
        d="M420 600Q470 556 560 540T640 516H700Q690 540 720 556T800 600Z"
        fill={mix('focus', 22)}
      />
      <Move kind="cross" s={12} vars={{ '--from': '-10px', '--to': '10px', '--turn': 'alternate' }}>
        <path
          d="M520 580h60M610 566h70M570 594h90M690 588h50"
          stroke="var(--sr-surface)"
          strokeWidth={3}
          strokeLinecap="round"
        />
      </Move>
      <Move kind="cross" s={18} vars={{ '--from': '-30px', '--to': '44px', '--turn': 'alternate' }}>
        <path d="M600 586q14-9 28 0l9-6v12l-9-6q-14 9-28 0z" fill={mix('primary', 72)} />
      </Move>
      <g fill="none" stroke={mix('noren', 45)} strokeLinecap="round">
        <path d="M470 548Q610 470 750 548" strokeWidth={10} />
        <path d="M470 522Q610 444 750 522" strokeWidth={5} />
        <path
          d="M470 516v32M520 498v28M566 486v26M610 482v26M654 486v26M700 498v28M750 516v32"
          strokeWidth={6}
        />
      </g>
      <path
        d="M-20 566Q200 540 440 570Q470 580 480 600H-20ZM740 600Q760 566 860 562T1220 552V600Z"
        fill={mix('border', 82)}
      />

      <Side at="left">
        <path
          d="M122 60v76M112 82h20M114 94h16M116 106h12"
          stroke={mix('wood-dark', 74)}
          strokeWidth={5}
          strokeLinecap="round"
        />
        <circle cx={122} cy={60} r={6} fill={mix('warning-bg', 40, 'wood')} />
        {[164, 236, 308, 380, 452].map((y, i) => (
          <Storey key={y} y={y} w={104 + i * 24} />
        ))}
        {/* wind bells on the lowest eaves */}
        {[14, 230].map((x, i) => (
          <Move
            key={x}
            kind="swing"
            s={3 + i}
            at={i}
            origin="top center"
            vars={{ '--deg': '9deg' }}
          >
            <path
              d={`M${x} 456v10m-6 12q0-12 6-12t6 12z`}
              fill={mix('wood', 80)}
              stroke={mix('wood-dark', 74)}
              strokeWidth={2}
            />
          </Move>
        ))}
        <path d="M20 508h204v24H20z" fill={mix('belt-edge', 48)} />
        <path d="M2 530h240l14 40H-12z" fill={mix('border', 95)} />
        <path
          d="M94 530h56l12 40H82zM90 543h64M86 556h72"
          fill="none"
          stroke={mix('wood', 55)}
          strokeWidth={2.5}
        />
        <Move kind="swing" s={9} at={3} origin="bottom center" vars={{ '--deg': '1.200deg' }}>
          <path
            d="M-6 600Q-2 520 6 470"
            stroke={mix('wood-dark', 80)}
            strokeWidth={9}
            fill="none"
          />
          <Clump x={2} y={450} r={46} seed={4} tint={62} />
        </Move>
      </Side>

      <Side at="right">
        {/* a stone lantern in the grass */}
        <path
          d="M984 580v-44h18v44zM970 536v-8h46v8zM976 528v-26h34v26zM964 502q16-14 29-16q13 2 29 16zM972 588v-8h42v8z"
          fill={mix('belt-edge', 58)}
        />
        <Move kind="pulse" s={5}>
          <path d="M985 507h16v17h-16z" fill="var(--sr-warning-bg)" />
        </Move>
        <path
          d="M1112 600Q1124 500 1108 420Q1096 350 1040 300M1110 430Q1136 360 1190 320M1112 470Q1150 430 1210 424M1106 396Q1072 380 1028 384"
          fill="none"
          stroke={mix('wood-dark', 82)}
          strokeWidth={17}
          strokeLinecap="round"
        />
        <path
          d="M1106 596Q1116 500 1102 424"
          fill="none"
          stroke={mix('wood', 62)}
          strokeWidth={5}
        />
        <Move kind="swing" s={11} origin="bottom center" vars={{ '--deg': '1.500deg' }}>
          <Clump x={1040} y={290} r={74} seed={1} tint={64} />
          <Clump x={1180} y={300} r={80} seed={2} tint={64} />
        </Move>
        <Move kind="swing" s={7} at={2} origin="right center" vars={{ '--deg': '2deg' }}>
          <Clump x={1024} y={380} r={52} seed={3} tint={76} />
          <Clump x={1200} y={414} r={56} seed={6} tint={76} />
        </Move>
        <Move kind="swing" s={8.5} at={5} origin="bottom center" vars={{ '--deg': '2deg' }}>
          <Clump x={1112} y={250} r={84} seed={5} tint={82} />
        </Move>
        <g fill="var(--sr-error)" className="scenery-react scenery-appear">
          {scatter(12, 26, 230, 210).map(({ x, y, k }, i) => (
            <path
              key={i}
              d={LEAF}
              transform={`translate(${990 + x} ${200 + y}) rotate(${Math.round(k * 360)}) scale(${(1 + k * 0.7).toFixed(2)})`}
            />
          ))}
        </g>
      </Side>

      {scatter(31, 26, 1160, 44).map(({ x, y, k }, i) => (
        <path
          key={i}
          d={LEAF}
          transform={`translate(${20 + x} ${552 + y}) rotate(${Math.round(k * 360)}) scale(${(0.5 + k * 0.4).toFixed(2)} ${(0.3 + k * 0.2).toFixed(2)})`}
          fill={mix(i % 3 ? 'primary' : 'error', x > 380 && x < 800 ? 30 : 62)}
        />
      ))}
    </>
  );
}

import { mix, Move, scatter, Side } from './scene';

const GLYPHS = '01{}[]<>=;$#';
/** [x, seconds to fall, seconds already gone, letters, near] */
const COLUMNS: ReadonlyArray<readonly [number, number, number, number, boolean]> = [
  [22, 13, 2, 16, true],
  [54, 21, 9, 11, false],
  [88, 16, 12, 14, true],
  [122, 26, 4, 9, false],
  [190, 30, 21, 8, false],
  [270, 34, 10, 7, false],
  [930, 33, 25, 7, false],
  [1010, 29, 8, 8, false],
  [1078, 25, 16, 9, false],
  [1112, 15, 5, 14, true],
  [1146, 22, 14, 11, false],
  [1180, 12, 8, 16, true],
];

/** a wireframe range: ridge line plus the lines running down from it */
const RIDGE: ReadonlyArray<readonly [number, number]> = [
  [-20, 470], [70, 392], [130, 440], [210, 350], [300, 446], [380, 410], [470, 462], [600, 470],
  [730, 462], [810, 402], [900, 448], [990, 346], [1070, 430], [1140, 380], [1220, 470],
]; // prettier-ignore

const FLOOR = Array.from(
  { length: 25 },
  (_, i) => `M${600 + (i - 12) * 34} 478L${600 + (i - 12) * 190} 600`,
).join('');

/** a salmon nigiri in characters */
const SUSHI = [
  '    .-~~~~~~-.',
  '  .(  //  //  ).',
  ' (  //  //  //  )',
  ' (______________)',
  ' (::::  ^_^ ::::)',
  "  '--..____..--'",
];

const Rack = ({ x, seed }: { x: number; seed: number }) => (
  <>
    <rect
      x={x}
      y={392}
      width={100}
      height={208}
      rx={4}
      fill={mix('surface-2', 100)}
      stroke={mix('belt-slat', 100)}
      strokeWidth={2}
    />
    {[0, 1, 2, 3, 4, 5].map((i) => (
      <rect
        key={i}
        x={x + 8}
        y={402 + i * 33}
        width={84}
        height={26}
        rx={2}
        fill={mix('bg', 60, 'surface')}
        stroke={mix('border', 100)}
        strokeWidth={1.5}
      />
    ))}
    <path
      d={[0, 1, 2, 3, 4, 5]
        .map((i) => `M${x + 48} ${411 + i * 33}h36M${x + 48} ${419 + i * 33}h26`)
        .join('')}
      stroke={mix('correct', 34)}
      strokeWidth={2}
    />
    {scatter(seed, 9, 3, 6).map((led, i) => (
      <Move key={i} kind="blink" s={0.9 + led.k * 2.6} at={led.k * 3}>
        <rect
          x={x + 14 + (i % 3) * 10}
          y={409 + Math.floor((i * 6) / 9) * 33}
          width={6}
          height={6}
          fill={i % 4 === 3 ? 'var(--sr-focus)' : 'var(--sr-correct)'}
        />
      </Move>
    ))}
  </>
);

/** Hacker Terminal: code raining over a wireframe land. Near the finish it brightens. */
export function TerminalScenery() {
  return (
    <>
      <defs>
        <linearGradient id="term-land" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={mix('success', 26)} />
          <stop offset="1" stopColor="var(--sr-bg)" />
        </linearGradient>
        <linearGradient id="term-scan" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--sr-correct)" stopOpacity="0" />
          <stop offset="0.8" stopColor="var(--sr-correct)" stopOpacity="0.08" />
          <stop offset="1" stopColor="var(--sr-correct)" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* a wire sun setting on the grid */}
      <g fill="none" stroke={mix('correct', 30)} strokeWidth={2.5}>
        <path d="M470 470a130 130 0 0 1 260 0" fill={mix('success', 10)} />
        <path d="M474 440h252M484 412h232M502 386h196M530 362h140" />
      </g>
      <path d={`M${RIDGE.map((p) => p.join(' ')).join('L')}V478H-20Z`} fill="url(#term-land)" />
      <g stroke={mix('correct', 38)} strokeWidth={1.5} fill="none">
        <path d={`M${RIDGE.map((p) => p.join(' ')).join('L')}`} strokeWidth={2.5} />
        <path
          d={RIDGE.map(
            ([x, y], i) =>
              `M${x} ${y}L${x - 34} 478M${x} ${y}L${x + 30} 478${i % 2 ? `M${x} ${y}V478` : ''}`,
          ).join('')}
          opacity={0.6}
        />
      </g>

      <path d="M-20 478h1240v130H-20z" fill="var(--sr-bg)" />
      <path d={FLOOR} stroke={mix('correct', 28)} strokeWidth={1.5} />
      <path d="M-20 478h1240" stroke={mix('correct', 60)} strokeWidth={2} />
      {/* the grid rolls towards you */}
      {[0, 1, 2, 3, 4].map((i) => (
        <Move
          key={i}
          kind="cross"
          s={10}
          at={i * 2}
          vars={{
            '--ease': 'cubic-bezier(.6,0,.9,.6)',
            '--from': '0px',
            '--to': '0px',
            '--drop': '122px',
          }}
        >
          <path d="M-20 479h1240" stroke={mix('correct', 40)} strokeWidth={1.5} />
        </Move>
      ))}

      {(['left', 'right'] as const).map((side) => (
        <Side key={side} at={side}>
          <g fontFamily="var(--font-mono)" className="scenery-react scenery-lit">
            {COLUMNS.filter(([x]) => x < 600 === (side === 'left')).map(([x, s, at, n, near]) => (
              <Move key={x} kind="code" s={s} at={at} vars={{ '--ease': `steps(${n * 4})` }}>
                <g fontSize={near ? 24 : 17} textAnchor="middle" fill="var(--sr-correct)">
                  {Array.from({ length: n }, (_, row) => (
                    <text
                      key={row}
                      x={x}
                      y={60 + row * (near ? 27 : 20)}
                      opacity={((row + 1) / n) * (near ? 0.95 : 0.5)}
                      fill={near && row === n - 1 ? 'var(--sr-text)' : undefined}
                    >
                      {GLYPHS[(x * 7 + row * 5) % GLYPHS.length]}
                    </text>
                  ))}
                </g>
              </Move>
            ))}
          </g>
        </Side>
      ))}

      <Side at="left">
        <Rack x={-8} seed={5} />
        {/* today's special, as a terminal would draw it */}
        <rect
          x={112}
          y={470}
          width={186}
          height={118}
          rx={5}
          fill={mix('bg', 100)}
          stroke={mix('belt-slat', 100)}
          strokeWidth={2}
        />
        <path d="M112 484h186" stroke={mix('belt-slat', 100)} strokeWidth={2} />
        <path d="M119 475h5v5h-5zM129 475h5v5h-5zM139 475h5v5h-5z" fill={mix('correct', 60)} />
        <text fontFamily="var(--font-mono)" fontSize={14} fill={mix('correct', 72)}>
          {SUSHI.map((line, i) => (
            // non-breaking spaces keep the drawing in shape
            <tspan key={i} x={128} y={503 + i * 14}>
              {line.replaceAll(' ', '\u00a0')}
            </tspan>
          ))}
        </text>
        <Move kind="step" s={1.2} vars={{ '--lo': 0 }}>
          <path d="M286 572h7v11h-7z" fill={mix('correct', 72)} />
        </Move>
      </Side>
      <Side at="right">
        <Rack x={1108} seed={9} />
        {/* an old monitor watching a pulse */}
        <rect
          x={948}
          y={474}
          width={142}
          height={96}
          rx={10}
          fill={mix('surface-2', 100)}
          stroke={mix('belt-slat', 100)}
          strokeWidth={3}
        />
        <rect x={960} y={485} width={118} height={72} rx={5} fill={mix('bg', 100)} />
        <path
          d="M1000 570h38l10 20h-58z"
          fill={mix('surface-2', 100)}
          stroke={mix('belt-slat', 100)}
          strokeWidth={2}
        />
        <path
          d="M964 522h22l8-20l12 40l10-28l6 8h50"
          fill="none"
          stroke={mix('correct', 75)}
          strokeWidth={3}
          strokeLinejoin="round"
        />
        <Move kind="cross" s={3} vars={{ '--from': '0px', '--to': '92px' }}>
          <path d="M962 487h16v68h-16z" fill="var(--sr-correct)" opacity={0.22} />
        </Move>
      </Side>

      <Move kind="cross" s={9} vars={{ '--from': '0px', '--to': '0px', '--drop': '900px' }}>
        <path d="M-20 -160h1240v110H-20z" fill="url(#term-scan)" />
      </Move>
    </>
  );
}

import { mix, Move, scatter, Side } from './scene';

/** one pixel of the drawing */
const P = 8;

/** A picture made of letters: each letter is a colour of the palette, anything else is clear. */
function Sprite({
  x,
  y,
  rows,
  colors,
}: {
  x: number;
  y: number;
  rows: string[];
  colors: Record<string, string>;
}) {
  return (
    <>
      {Object.entries(colors).map(([letter, fill]) => (
        <path
          key={letter}
          fill={fill}
          d={rows
            .flatMap((row, r) =>
              // runs of the same letter become one bar
              [...row.matchAll(new RegExp(`${letter}+`, 'g'))].map(
                (run) =>
                  `M${x + run.index * P} ${y + r * P}h${run[0].length * P}v${P}h-${run[0].length * P}z`,
              ),
            )
            .join('')}
        />
      ))}
    </>
  );
}

const CLOUD = [
  '.....aaaa',
  '...aaaaaaaa..aa',
  '..aaaaaaaaaaaaaa',
  'aaaaaaaaaaaaaaaaaa',
  'aaabbaaaabbbaaabba',
  '.bbbbbbbbbbbbbbbb',
];
const NIGIRI = [
  '...oooooo',
  '.oowooowoo',
  'oowooowooow',
  'ooooooooooo',
  'wwkwwwwwkww',
  'wwwwkkkwwww',
  '.wwwwwwwww',
];
const COIN = ['.yyyy', 'yyddyy', 'yydyyy', 'yydyyy', 'yyddyy', '.yyyy'];
const BLOCK = [
  'yyyyyyyyyy',
  'ydyyyyyydy',
  'yyyddddyyy',
  'yyyddyddyy',
  'yyyyyyddyy',
  'yyyyyddyyy',
  'yyyyyyyyyy',
  'yyyyyddyyy',
  'ydyyyyyydy',
  'dddddddddd',
];
const PIPE = [
  'lggggggggggd',
  'lggggggggggd',
  'lggggggggggd',
  '.lggggggggd',
  '.lggggggggd',
  '.lggggggggd',
  '.lggggggggd',
  '.lggggggggd',
  '.lggggggggd',
];
const CASTLE = [
  '....a.aa.a', '....aaaaaa', '.....akka', '.....akka', 'a.aa.aaaa.aa.a', 'aaaaaaaaaaaaaa', 'abaaaabaaaabaa', 'aaaaaaaaaaaaaa',
  'aabaaakkaabaaa', 'aaaaakkkkaaaaa', 'abaaakkkkaabaa', 'aaaaakkkkaaaaa', 'aabaakkkkabaaa',
]; // prettier-ignore
const MOON = [
  '...aaaaa',
  '.aaaaaaaaa',
  '.aabaaaaaa',
  'aaabbaaaaaa',
  'aaaaaaabaaa',
  'aaaaaaaaaaa',
  'aabaaaaaaaa',
  '.aaaaabbaa',
  '.aaaaaaaaa',
  '...aaaaa',
];

/** a stepped hill, `size` pixels high */
const hill = (x: number, size: number, step = 2) =>
  Array.from(
    { length: size },
    (_, i) =>
      `M${x - (i + 1) * step * P} ${600 - (size - i) * P}h${(i + 1) * step * 2 * P}v${P}h-${(i + 1) * step * 2 * P}z`,
  ).join('');

/** snow on the top of a `hill` with steps of one */
const cap = (x: number, size: number) =>
  [1, 2, 3, 4, 5]
    .map((w, i) => `M${x - w * P} ${600 - (size - i) * P}h${w * 2 * P}v${P}h-${w * 2 * P}z`)
    .join('') +
  [-5, -2, 1, 3]
    .map((c) => `M${x + c * P} ${600 - (size - 5) * P}h${P * 2}v${P}h-${P * 2}z`)
    .join('');

const GRASS = Array.from({ length: 78 }, (_, i) => `M${-24 + i * 16} 560h8v8h-8z`).join('');
const BRICKS = Array.from(
  { length: 40 },
  (_, i) => `M${-24 + i * 32} 576h24v8h-24zM${-8 + i * 32} 592h24v8h-24z`,
).join('');
const STARS = scatter(8, 34, 1200, 330).map(
  (s) => `M${s.x - (s.x % P)} ${s.y - (s.y % P)}h4v4h-4z`,
);

/** 8-bit: a side-scrolling evening. Near the finish the castle raises its flag. */
export function PixelScenery() {
  const gold = { y: mix('primary', 85), d: mix('wood', 90) };
  const sushi = { o: '#ff8b5e', w: '#f4f4f4', k: '#1a1c2c' };
  const pipe = { l: mix('correct', 72), g: mix('success', 72), d: mix('success', 38) };
  return (
    <g shapeRendering="crispEdges">
      <path d={STARS.slice(0, 17).join('')} fill={mix('text', 45)} />
      <Move kind="step" s={2.4} vars={{ '--lo': 0.15 }}>
        <path d={STARS.slice(17).join('')} fill={mix('text', 70)} />
      </Move>
      <Sprite
        x={880}
        y={56}
        rows={MOON}
        colors={{ a: mix('primary', 50), b: mix('primary', 32) }}
      />

      <path
        d={[
          hill(140, 30, 1),
          hill(420, 40, 1),
          hill(700, 28, 1),
          hill(960, 44, 1),
          hill(1180, 32, 1),
        ].join('')}
        fill={mix('noren', 34)}
      />
      <path d={cap(420, 40) + cap(960, 44)} fill={mix('text', 34)} />

      <Move
        kind="cross"
        s={90}
        at={20}
        vars={{ '--from': '-700px', '--to': '900px', '--ease': 'steps(200)' }}
      >
        <Sprite
          x={220}
          y={120}
          rows={CLOUD}
          colors={{ a: mix('border', 70), b: mix('border', 42) }}
        />
        <Sprite
          x={700}
          y={176}
          rows={CLOUD}
          colors={{ a: mix('border', 55), b: mix('border', 34) }}
        />
      </Move>
      <Move
        kind="cross"
        s={52}
        at={33}
        vars={{ '--from': '-1100px', '--to': '600px', '--ease': 'steps(212)' }}
      >
        <Sprite
          x={860}
          y={264}
          rows={CLOUD}
          colors={{ a: mix('border', 90), b: mix('border', 60) }}
        />
      </Move>

      <path
        d={[hill(60, 15), hill(330, 11), hill(560, 13), hill(820, 10), hill(1120, 17)].join('')}
        fill={mix('success', 38)}
      />
      <path d={[hill(200, 9), hill(690, 8), hill(960, 9)].join('')} fill={mix('success', 24)} />
      <path d="M-24 560h1248v40H-24z" fill={mix('wood-dark', 85)} />
      <path d="M-24 552h1248v8H-24z" fill={mix('success', 70)} />
      <path d={GRASS} fill={mix('success', 70)} />
      <path d={BRICKS} fill={mix('wood', 42)} />

      <Side at="left">
        {/* someone looks out of the pipe now and then */}
        <Move kind="hop" s={7} at={1.5}>
          <Sprite x={28} y={432} rows={NIGIRI} colors={sushi} />
        </Move>
        <Sprite x={24} y={480} rows={PIPE} colors={pipe} />
        <Sprite x={150} y={328} rows={BLOCK} colors={gold} />
        <Sprite x={230} y={328} rows={BLOCK} colors={gold} />
        {[0, 1, 2].map((i) => (
          <Move key={i} kind="coin" s={1.2} at={i * 0.15} origin="center">
            <Sprite x={160 + i * 64} y={256} rows={COIN} colors={gold} />
          </Move>
        ))}
      </Side>
      <Side at="right">
        <g className="scenery-react scenery-flag">
          <path d="M1112 376h8v72h-8z" fill={mix('text', 80)} />
          <path d="M1120 376h48v8h-8v8h-8v8h8v8h8v8h-48z" fill="var(--sr-primary)" />
        </g>
        <Sprite
          x={1064}
          y={448}
          rows={CASTLE}
          colors={{ a: mix('wood', 90), b: mix('wood-dark', 90), k: mix('bg', 100) }}
        />
        <Move kind="step" s={1.1} vars={{ '--lo': 0.4 }}>
          <path d="M1112 480h8v8h-8z" fill="var(--sr-primary)" />
        </Move>
        <Move
          kind="cross"
          s={9}
          at={3}
          vars={{ '--from': '0px', '--to': '-88px', '--ease': 'steps(11)', '--turn': 'alternate' }}
        >
          <Move kind="hop" s={1} vars={{ '--up': '-8px' }}>
            <Sprite x={968} y={496} rows={NIGIRI} colors={{ ...sushi, o: '#e86a92' }} />
          </Move>
        </Move>
      </Side>
    </g>
  );
}

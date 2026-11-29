const COLUMNS = [20, 70, 120, 170, 1030, 1080, 1130, 1180];
const GLYPHS = '01{}[]<>=;$#';

/** a column of characters, the same on every visit */
const column = (seed: number) =>
  Array.from({ length: 18 }, (_, row) => GLYPHS[(seed * 7 + row * 5) % GLYPHS.length]);

/** Hacker Terminal: faint columns of code. Near the finish they brighten. */
export function TerminalScenery() {
  return (
    <g
      fill="var(--sr-correct)"
      fontFamily="var(--font-mono)"
      fontSize={22}
      textAnchor="middle"
      className="scenery-react scenery-dim"
    >
      {COLUMNS.map((x, i) => (
        <g
          key={x}
          className="scenery-anim scenery-flicker"
          style={{ animationDelay: `${-i * 1.1}s` }}
        >
          {column(i + 1).map((glyph, row) => (
            <text key={row} x={x} y={40 + row * 32}>
              {glyph}
            </text>
          ))}
        </g>
      ))}
    </g>
  );
}

/** DESIGN §7 – pieces shared by the sushi drawings. All use viewBox 0 0 64 48. */

export const FACE = '#1F2A24';
export const RICE = '#FFFDF7';
export const NORI = '#1B2620';

export interface FaceSpec {
  ex1: number;
  ex2: number;
  ey: number;
  fc?: string;
}

export function Face({ ex1, ex2, ey, fc = FACE }: FaceSpec) {
  const mx = (ex1 + ex2) / 2;
  const light = fc !== FACE;
  return (
    <g>
      <circle cx={ex1} cy={ey} r={2} fill={fc} />
      <circle cx={ex2} cy={ey} r={2} fill={fc} />
      {!light && (
        <>
          <circle cx={ex1 - 0.6} cy={ey - 0.7} r={0.7} fill="#FFFFFF" />
          <circle cx={ex2 - 0.6} cy={ey - 0.7} r={0.7} fill="#FFFFFF" />
        </>
      )}
      <path
        d={`M${mx - 3} ${ey + 3.5} Q${mx} ${ey + 6.5} ${mx + 3} ${ey + 3.5}`}
        stroke={fc}
        strokeWidth={1.6}
        fill="none"
        strokeLinecap="round"
      />
      <ellipse cx={ex1 - 4} cy={ey + 3.5} rx={2.2} ry={1.3} fill="#FF9AA2" opacity={0.7} />
      <ellipse cx={ex2 + 4} cy={ey + 3.5} rx={2.2} ry={1.3} fill="#FF9AA2" opacity={0.7} />
    </g>
  );
}

export const RiceBlock = () => (
  <rect x={10} y={22} width={44} height={17} rx={8} fill={RICE} stroke="#E8DFCF" strokeWidth={1} />
);

export const stripe = (d: string, stroke: string, width = 2, opacity = 0.8) => (
  <path
    key={d}
    d={d}
    stroke={stroke}
    strokeWidth={width}
    strokeLinecap="round"
    fill="none"
    opacity={opacity}
  />
);

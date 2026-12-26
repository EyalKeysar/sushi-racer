import type { CSSProperties } from 'react';

/** DESIGN §7 – pieces shared by the sushi drawings. All use viewBox 0 0 64 48. */

export const FACE = '#1F2A24';
export const RICE = '#FFFDF7';
export const NORI = '#1B2620';

export type SushiMood = 'idle' | 'focused' | 'hype' | 'wince' | 'celebrate' | 'dizzy' | 'sleep';

export interface FaceSpec {
  ex1: number;
  ex2: number;
  ey: number;
  fc?: string;
}

export interface FaceProps extends FaceSpec {
  mood?: SushiMood;
  /** staggers the blink rhythm across sushi on screen */
  blinkDelay?: string;
}

export function Face({ ex1, ex2, ey, fc = FACE, mood = 'idle', blinkDelay }: FaceProps) {
  const mx = (ex1 + ex2) / 2;
  const light = fc !== FACE;
  const eyeStyle = blinkDelay ? ({ '--blink-delay': blinkDelay } as CSSProperties) : undefined;

  if (mood === 'wince') {
    return (
      <g data-mood="wince">
        <path
          d={`M${ex1 - 2.4} ${ey - 2} L${ex1 + 1.8} ${ey} L${ex1 - 2.4} ${ey + 2}`}
          stroke={fc}
          strokeWidth={1.7}
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d={`M${ex2 + 2.4} ${ey - 2} L${ex2 - 1.8} ${ey} L${ex2 + 2.4} ${ey + 2}`}
          stroke={fc}
          strokeWidth={1.7}
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d={`M${mx - 3.5} ${ey + 5} Q${mx - 1.7} ${ey + 3} ${mx} ${ey + 5} Q${mx + 1.7} ${ey + 7} ${mx + 3.5} ${ey + 5}`}
          stroke={fc}
          strokeWidth={1.5}
          fill="none"
          strokeLinecap="round"
        />
        <path
          d={`M${ex2 + 6} ${ey - 4} Q${ex2 + 8.5} ${ey - 0.5} ${ex2 + 6} ${ey + 1.5} Q${ex2 + 3.5} ${ey - 0.5} ${ex2 + 6} ${ey - 4} Z`}
          fill="#7AD0FF"
          stroke="#2A84B8"
          strokeWidth={0.5}
        />
      </g>
    );
  }

  if (mood === 'celebrate') {
    return (
      <g data-mood="celebrate">
        <path
          d={`M${ex1 - 2.4} ${ey + 1} Q${ex1} ${ey - 2.6} ${ex1 + 2.4} ${ey + 1}`}
          stroke={fc}
          strokeWidth={1.8}
          fill="none"
          strokeLinecap="round"
        />
        <path
          d={`M${ex2 - 2.4} ${ey + 1} Q${ex2} ${ey - 2.6} ${ex2 + 2.4} ${ey + 1}`}
          stroke={fc}
          strokeWidth={1.8}
          fill="none"
          strokeLinecap="round"
        />
        <path
          d={`M${mx - 3.6} ${ey + 3.2} Q${mx} ${ey + 8} ${mx + 3.6} ${ey + 3.2} Z`}
          fill="#FF6B81"
          stroke={fc}
          strokeWidth={1.2}
          strokeLinejoin="round"
        />
        <ellipse cx={ex1 - 4} cy={ey + 3.5} rx={2.5} ry={1.5} fill="#FF8599" opacity={0.85} />
        <ellipse cx={ex2 + 4} cy={ey + 3.5} rx={2.5} ry={1.5} fill="#FF8599" opacity={0.85} />
        <path
          className="sushi-sparkle"
          d={`M${ex1 - 8} ${ey - 6} l1 -2.5 l1 2.5 l2.5 1 l-2.5 1 l-1 2.5 l-1 -2.5 l-2.5 -1 Z`}
          fill="#FFD600"
        />
        <path
          className="sushi-sparkle"
          style={{ '--sparkle-delay': '0.45s' } as CSSProperties}
          d={`M${ex2 + 8} ${ey - 7} l0.8 -2 l0.8 2 l2 0.8 l-2 0.8 l-0.8 2 l-0.8 -2 l-2 -0.8 Z`}
          fill="#FFD600"
        />
      </g>
    );
  }

  if (mood === 'dizzy') {
    return (
      <g data-mood="dizzy">
        <path
          d={`M${ex1 - 2} ${ey - 2} L${ex1 + 2} ${ey + 2} M${ex1 + 2} ${ey - 2} L${ex1 - 2} ${ey + 2}`}
          stroke={fc}
          strokeWidth={1.6}
          strokeLinecap="round"
        />
        <path
          d={`M${ex2 - 2} ${ey - 2} L${ex2 + 2} ${ey + 2} M${ex2 + 2} ${ey - 2} L${ex2 - 2} ${ey + 2}`}
          stroke={fc}
          strokeWidth={1.6}
          strokeLinecap="round"
        />
        <path
          d={`M${mx - 3} ${ey + 5} Q${mx} ${ey + 2.8} ${mx + 3} ${ey + 5}`}
          stroke={fc}
          strokeWidth={1.5}
          fill="none"
          strokeLinecap="round"
        />
      </g>
    );
  }

  if (mood === 'sleep') {
    return (
      <g data-mood="sleep">
        <path
          d={`M${ex1 - 2.3} ${ey} Q${ex1} ${ey + 1.8} ${ex1 + 2.3} ${ey}`}
          stroke={fc}
          strokeWidth={1.6}
          fill="none"
          strokeLinecap="round"
        />
        <path
          d={`M${ex2 - 2.3} ${ey} Q${ex2} ${ey + 1.8} ${ex2 + 2.3} ${ey}`}
          stroke={fc}
          strokeWidth={1.6}
          fill="none"
          strokeLinecap="round"
        />
        <circle cx={mx} cy={ey + 4.5} r={1.4} fill={fc} opacity={0.75} />
      </g>
    );
  }

  const lookOffset = mood === 'focused' || mood === 'hype' ? 0.55 : 0;

  return (
    <g data-mood={mood}>
      <g className="sushi-eyes" style={eyeStyle}>
        <circle cx={ex1} cy={ey} r={2} fill={fc} />
        <circle cx={ex2} cy={ey} r={2} fill={fc} />
        {!light && (
          <>
            <circle
              cx={ex1 - 0.6 + lookOffset}
              cy={ey - 0.7}
              r={mood === 'hype' ? 0.95 : 0.7}
              fill="#FFFFFF"
            />
            <circle
              cx={ex2 - 0.6 + lookOffset}
              cy={ey - 0.7}
              r={mood === 'hype' ? 0.95 : 0.7}
              fill="#FFFFFF"
            />
          </>
        )}
      </g>
      {(mood === 'focused' || mood === 'hype') && (
        <path
          d={`M${ex1 - 2.2} ${ey - 3.6} L${ex1 + 2} ${ey - 2.4} M${ex2 + 2.2} ${ey - 3.6} L${ex2 - 2} ${ey - 2.4}`}
          stroke={fc}
          strokeWidth={1.4}
          strokeLinecap="round"
        />
      )}
      {mood === 'hype' ? (
        <>
          <path
            d={`M${mx - 3.4} ${ey + 3.2} Q${mx} ${ey + 7.5} ${mx + 3.4} ${ey + 3.2} Z`}
            fill="#FF6B81"
            stroke={fc}
            strokeWidth={1.1}
            strokeLinejoin="round"
          />
          <path
            className="sushi-sparkle"
            d={`M${ex2 + 7.5} ${ey - 5.5} l0.8 -2 l0.8 2 l2 0.8 l-2 0.8 l-0.8 2 l-0.8 -2 l-2 -0.8 Z`}
            fill="#FFD600"
          />
        </>
      ) : mood === 'focused' ? (
        <path
          d={`M${mx - 2.5} ${ey + 4.2} Q${mx} ${ey + 5.6} ${mx + 2.5} ${ey + 4.2}`}
          stroke={fc}
          strokeWidth={1.6}
          fill="none"
          strokeLinecap="round"
        />
      ) : (
        <path
          d={`M${mx - 3} ${ey + 3.5} Q${mx} ${ey + 6.5} ${mx + 3} ${ey + 3.5}`}
          stroke={fc}
          strokeWidth={1.6}
          fill="none"
          strokeLinecap="round"
        />
      )}
      <ellipse
        cx={ex1 - 4}
        cy={ey + 3.5}
        rx={mood === 'hype' ? 2.6 : 2.2}
        ry={mood === 'hype' ? 1.5 : 1.3}
        fill="#FF9AA2"
        opacity={mood === 'hype' ? 0.9 : 0.7}
      />
      <ellipse
        cx={ex2 + 4}
        cy={ey + 3.5}
        rx={mood === 'hype' ? 2.6 : 2.2}
        ry={mood === 'hype' ? 1.5 : 1.3}
        fill="#FF9AA2"
        opacity={mood === 'hype' ? 0.9 : 0.7}
      />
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

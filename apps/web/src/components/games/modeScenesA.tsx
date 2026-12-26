import type { CSSProperties, ReactNode } from 'react';

export interface ModeScene {
  bg: string;
  art: ReactNode;
}

/** Reusable mini sushi piece inside a mode illustration (drawn at local 0,0). */
export function MiniSushi({
  x,
  y,
  top = '#FF8A65',
  stripeColor = '#FFE3D6',
  plate = '#FF7A59',
  className,
  style,
}: {
  x: number;
  y: number;
  top?: string;
  stripeColor?: string;
  plate?: string;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <g className={className} style={style}>
        <ellipse cx={22} cy={29} rx={21} ry={4.5} fill={plate} />
        <ellipse cx={22} cy={28} rx={16} ry={3} fill="#FFFDF7" />
        <rect x={7} y={16} width={30} height={11} rx={5.5} fill="#FFFDF7" stroke="#E8DFCF" />
        <path d="M5 19 Q7 8 22 8 Q37 8 39 19 Q37 22 22 22 Q7 22 5 19 Z" fill={top} />
        <path
          d="M15 11 Q17 15 16 20 M24 10 Q26 15 25 20 M32 11 Q34 15 33 20"
          stroke={stripeColor}
          strokeWidth={1.6}
          strokeLinecap="round"
          fill="none"
          opacity={0.85}
        />
        <g className="sushi-eyes">
          <circle cx={18.5} cy={14.5} r={1.6} fill="#1F2A24" />
          <circle cx={25.5} cy={14.5} r={1.6} fill="#1F2A24" />
        </g>
        <path
          d="M20 17.5 Q22 19.5 24 17.5"
          stroke="#1F2A24"
          strokeWidth={1.3}
          strokeLinecap="round"
          fill="none"
        />
        <ellipse cx={15.5} cy={17} rx={1.8} ry={1} fill="#FF9AA2" opacity={0.75} />
        <ellipse cx={28.5} cy={17} rx={1.8} ry={1} fill="#FF9AA2" opacity={0.75} />
      </g>
    </g>
  );
}

export function Sparkle({
  x,
  y,
  size = 6,
  delay = '0s',
  fill = '#FFD600',
}: {
  x: number;
  y: number;
  size?: number;
  delay?: string;
  fill?: string;
}) {
  return (
    <path
      className="menu-shimmer"
      style={{ '--float-delay': delay } as CSSProperties}
      d={`M${x} ${y - size} l${size * 0.25} ${size * 0.75} l${size * 0.75} ${size * 0.25} l${-size * 0.75} ${size * 0.25} l${-size * 0.25} ${size * 0.75} l${-size * 0.25} ${-size * 0.75} l${-size * 0.75} ${-size * 0.25} l${size * 0.75} ${-size * 0.25} Z`}
      fill={fill}
    />
  );
}

export const SCENES_A: Record<string, ModeScene> = {
  public: {
    bg: 'from-[#FFE4D6] via-[#FFF3E6] to-[#FFD2BC] dark:from-[#3A221B] dark:via-[#2C1D1A] dark:to-[#45261D]',
    art: (
      <>
        <rect x={0} y={40} width={220} height={18} rx={4} fill="#3C4448" opacity={0.9} />
        <rect x={0} y={70} width={220} height={18} rx={4} fill="#3C4448" opacity={0.9} />
        <path d="M12 49 h180 M12 79 h180" stroke="#647077" strokeWidth={2} strokeDasharray="6 14" />
        <rect x={198} y={24} width={22} height={74} rx={4} fill="#B07A47" />
        <rect x={198} y={24} width={22} height={14} rx={2} fill="#2D4A7A" />
        <g stroke="#FF7A59" strokeWidth={2.2} strokeLinecap="round">
          <line x1={82} y1={35} x2={58} y2={35} className="speed-line" />
          <line
            x1={76}
            y1={43}
            x2={50}
            y2={43}
            className="speed-line"
            style={{ '--line-delay': '0.2s' } as CSSProperties}
          />
          <line
            x1={56}
            y1={68}
            x2={34}
            y2={68}
            className="speed-line"
            style={{ '--line-delay': '0.35s' } as CSSProperties}
          />
        </g>
        <MiniSushi x={92} y={24} className="menu-zoom" />
        <MiniSushi
          x={58}
          y={54}
          top="#F6C744"
          stripeColor="#FFF2B2"
          plate="#6DBE45"
          className="menu-zoom"
          style={{ '--float-delay': '0.45s' } as CSSProperties}
        />
        <Sparkle x={175} y={24} size={7} />
      </>
    ),
  },

  practice: {
    bg: 'from-[#E2F2DB] via-[#F2F8EC] to-[#D2EBC8] dark:from-[#1B2D1E] dark:via-[#1E2920] dark:to-[#243827]',
    art: (
      <>
        <rect x={24} y={62} width={172} height={24} rx={8} fill="#7FB539" opacity={0.35} />
        <rect x={34} y={66} width={152} height={16} rx={6} fill="#3C4448" opacity={0.85} />
        <g transform="translate(154 34)">
          <rect x={0} y={14} width={22} height={22} rx={6} fill="#5C8A4D" />
          <ellipse cx={11} cy={14} rx={11} ry={3.5} fill="#A3D47E" />
          <path
            d="M7 8 Q5 2 8 -4"
            stroke="#FFFDF7"
            strokeWidth={2}
            strokeLinecap="round"
            fill="none"
            className="counter-steam"
          />
          <path
            d="M15 8 Q17 2 14 -4"
            stroke="#FFFDF7"
            strokeWidth={2}
            strokeLinecap="round"
            fill="none"
            className="counter-steam"
            style={{ '--steam-delay': '1s' } as CSSProperties}
          />
        </g>
        <ellipse cx={42} cy={26} rx={6} ry={3.5} fill="#FF9AA2" className="menu-float" />
        <ellipse
          cx={126}
          cy={20}
          rx={5}
          ry={3}
          fill="#FFB7C5"
          className="menu-float"
          style={{ '--float-delay': '0.9s' } as CSSProperties}
        />
        <MiniSushi
          x={78}
          y={42}
          top="#6DBE45"
          stripeColor="#D9F5C4"
          plate="#7FB539"
          className="menu-float"
        />
      </>
    ),
  },

  daily: {
    bg: 'from-[#FFF1C2] via-[#FFF8DD] to-[#FFE08A] dark:from-[#3A2E14] dark:via-[#2C2414] dark:to-[#453516]',
    art: (
      <>
        <polygon points="110,4 58,96 162,96" fill="#FFD600" opacity={0.22} />
        <ellipse cx={110} cy={80} rx={52} ry={11} fill="#E5A910" opacity={0.4} />
        <ellipse cx={110} cy={76} rx={44} ry={9} fill="#F6C744" />
        <ellipse cx={110} cy={74} rx={36} ry={6.5} fill="#FFFDF7" />
        <g className="menu-float" style={{ '--float-delay': '0.2s' } as CSSProperties}>
          <path
            d="M96 34 L100 22 L110 29 L120 22 L124 34 Z"
            fill="#FFD600"
            stroke="#C78A00"
            strokeWidth={1.2}
          />
        </g>
        <MiniSushi x={88} y={42} top="#FF8A65" plate="#F6C744" className="menu-wobble" />
        <Sparkle x={54} y={32} size={8} delay="0s" />
        <Sparkle x={166} y={28} size={7} delay="0.6s" />
        <Sparkle x={156} y={64} size={5} delay="1.1s" />
      </>
    ),
  },

  endless: {
    bg: 'from-[#FFD9DE] via-[#FFECEF] to-[#FFC2B5] dark:from-[#3E1B22] dark:via-[#2D181C] dark:to-[#4A2024]',
    art: (
      <>
        <rect x={0} y={58} width={220} height={24} rx={4} fill="#3C4448" />
        <path d="M8 70 h204" stroke="#647077" strokeWidth={2.5} strokeDasharray="8 14" />
        <g transform="translate(14 26)">
          <path className="chopstick-top" d="M0 4 L74 26 L72 31 L0 16 Z" fill="#B07A47" />
          <path className="chopstick-bottom" d="M0 54 L74 34 L72 29 L0 42 Z" fill="#8A5A31" />
        </g>
        <g stroke="#E8455C" strokeWidth={2} strokeLinecap="round">
          <line x1={124} y1={46} x2={104} y2={46} className="speed-line" />
          <line
            x1={120}
            y1={56}
            x2={98}
            y2={56}
            className="speed-line"
            style={{ '--line-delay': '0.22s' } as CSSProperties}
          />
        </g>
        <MiniSushi
          x={132}
          y={40}
          top="#FF9E6B"
          plate="#E8455C"
          className="menu-zoom"
          style={{ '--float-delay': '0.1s' } as CSSProperties}
        />
      </>
    ),
  },

  code: {
    bg: 'from-[#DCE8FF] via-[#EEF4FF] to-[#CFE0FF] dark:from-[#17223B] dark:via-[#151D30] dark:to-[#1C2A48]',
    art: (
      <>
        <rect
          x={28}
          y={18}
          width={112}
          height={66}
          rx={10}
          fill="#1E2738"
          stroke="#3C4E70"
          strokeWidth={2}
        />
        <circle cx={40} cy={28} r={3} fill="#FF6B81" />
        <circle cx={50} cy={28} r={3} fill="#FFD600" />
        <circle cx={60} cy={28} r={3} fill="#7FB539" />
        <rect x={38} y={40} width={44} height={5} rx={2.5} fill="#7AA7FF" />
        <rect x={38} y={50} width={64} height={5} rx={2.5} fill="#9BD45A" />
        <rect x={38} y={60} width={34} height={5} rx={2.5} fill="#FF9F85" />
        <rect x={76} y={60} width={7} height={5} rx={1} fill="#FFFDF7" className="caret-blink" />
        <text
          x={168}
          y={32}
          fontSize={16}
          fontWeight={700}
          fontFamily="var(--font-mono)"
          fill="#2D6CDF"
          className="menu-float"
        >
          {'{ }'}
        </text>
        <MiniSushi
          x={144}
          y={50}
          top="#8B4A2B"
          stripeColor="#D49263"
          plate="#2D6CDF"
          className="menu-wobble"
        />
      </>
    ),
  },
};

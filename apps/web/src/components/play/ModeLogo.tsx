import { useId, type ReactNode } from 'react';
import { NORI, RICE } from '../sushi/parts';

/** One badge per way to play. All share viewBox 0 0 64 64 and are clipped to the badge. */

const INK = '#2B2F33';
const TUNA = '#D8344A';

const pubLines = [24, 30, 36].map((y, i) => (
  <rect key={y} x={4} y={y} width={[10, 7, 12][i]} height={2.5} rx={1.25} fill="#FFFFFF" />
));

const LOGOS: Record<string, { bg: string; art: ReactNode }> = {
  // a salmon nigiri speeding along the belt to a finish flag
  public: {
    bg: '#2D3A8C',
    art: (
      <>
        <rect x={4} y={46} width={56} height={8} rx={4} fill={INK} />
        {[10, 18, 26, 34, 42, 50].map((x) => (
          <rect key={x} x={x} y={47.5} width={2} height={5} fill="#5A6068" />
        ))}
        {pubLines}
        <rect x={20} y={31} width={30} height={13} rx={6} fill={RICE} />
        <path d="M18 34 Q20 22 35 22 Q50 22 52 34 Q50 38 35 38 Q20 38 18 34 Z" fill="#FF8A65" />
        <path d="M27 25 Q30 30 28 36" stroke="#FFE3D6" strokeWidth={1.8} fill="none" />
        <path d="M37 23 Q40 29 38 37" stroke="#FFE3D6" strokeWidth={1.8} fill="none" />
        <rect x={45} y={6} width={1.8} height={14} fill="#FFFFFF" />
        {[0, 1, 2].flatMap((c) =>
          [0, 1].map((r) => (
            <rect
              key={`${c}${r}`}
              x={46.8 + c * 4}
              y={6 + r * 4}
              width={4}
              height={4}
              fill={(c + r) % 2 ? INK : '#FFFFFF'}
            />
          )),
        )}
      </>
    ),
  },
  // a keycap with a tamago on it
  practice: {
    bg: '#2FA58A',
    art: (
      <>
        <rect x={13} y={13} width={38} height={39} rx={8} fill="#CFC6B4" />
        <rect x={16} y={14} width={32} height={31} rx={6} fill={RICE} />
        <rect x={20} y={31} width={24} height={9} rx={4.5} fill="#FFF6E2" stroke="#E8DFCF" />
        <rect x={19} y={23} width={26} height={10} rx={3} fill="#F6C744" />
        <rect x={19} y={23} width={26} height={3} rx={1.5} fill="#FADB7A" />
        <rect x={36} y={22} width={4.5} height={19} rx={1} fill={NORI} />
      </>
    ),
  },
  // a calendar page with the day's ebi
  daily: {
    bg: '#E9A23B',
    art: (
      <>
        <rect x={13} y={14} width={38} height={38} rx={5} fill={RICE} />
        <path d="M13 19 Q13 14 18 14 L46 14 Q51 14 51 19 L51 25 L13 25 Z" fill={TUNA} />
        <rect x={21} y={10} width={3.5} height={9} rx={1.75} fill={NORI} />
        <rect x={39.5} y={10} width={3.5} height={9} rx={1.75} fill={NORI} />
        <rect x={20} y={38} width={23} height={9} rx={4.5} fill="#FFF6E2" stroke="#E8DFCF" />
        <path
          d="M17 39 Q19 30 31 30 Q41 30 44 35 L49 31 L49 41 L44 37 Q39 41 31 41 Q19 41 17 39 Z"
          fill="#FF9E7A"
        />
        {[25, 31, 37].map((x) => (
          <path
            key={x}
            d={`M${x} 31 Q${x + 2} 35 ${x} 40`}
            stroke="#FFD8C7"
            strokeWidth={1.5}
            fill="none"
          />
        ))}
        <path
          d="M54 6 L55.5 10.5 L60 12 L55.5 13.5 L54 18 L52.5 13.5 L48 12 L52.5 10.5 Z"
          fill="#FFFFFF"
        />
      </>
    ),
  },
  // a belt that loops forever, with an unagi riding it
  endless: {
    bg: '#6B4FBB',
    art: (
      <>
        <path
          d="M32 34 C24 22 9 22 9 34 C9 46 24 46 32 34 C40 22 55 22 55 34 C55 46 40 46 32 34 Z"
          stroke={INK}
          strokeWidth={8}
          fill="none"
        />
        <path
          d="M32 34 C24 22 9 22 9 34 C9 46 24 46 32 34 C40 22 55 22 55 34 C55 46 40 46 32 34 Z"
          stroke="#4A5058"
          strokeWidth={8}
          strokeDasharray="1.5 5"
          fill="none"
        />
        <rect x={10} y={20} width={14} height={6} rx={3} fill={RICE} />
        <path d="M9 22 Q10 15 17 15 Q24 15 25 22 Q17 24.5 9 22 Z" fill="#8B4A2B" />
        <path d="M13 18 L21 18" stroke="#C9874F" strokeWidth={1.4} strokeLinecap="round" />
      </>
    ),
  },
  // a kappa maki between code brackets
  code: {
    bg: '#2E7D4F',
    art: (
      <>
        {['M16 21 L7 32 L16 43', 'M48 21 L57 32 L48 43'].map((d) => (
          <path
            key={d}
            d={d}
            stroke={RICE}
            strokeWidth={4.5}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        ))}
        <circle cx={32} cy={32} r={14} fill={NORI} />
        <circle cx={32} cy={32} r={11} fill={RICE} />
        <circle cx={32} cy={32} r={5.5} fill="#5FB35A" />
        <circle cx={32} cy={32} r={3.2} fill="#CDEBA7" />
        <circle cx={30.8} cy={31.2} r={0.7} fill="#5FB35A" />
        <circle cx={33.2} cy={32.8} r={0.7} fill="#5FB35A" />
      </>
    ),
  },
  // a shield with a tuna maki
  defense: {
    bg: '#2F6FB5',
    art: (
      <>
        <path d="M32 7 L52 14 L52 31 Q52 47 32 57 Q12 47 12 31 L12 14 Z" fill={RICE} />
        <path d="M32 12 L47 17.5 L47 31 Q47 43 32 51 Q17 43 17 31 L17 17.5 Z" fill="#FFD166" />
        <circle cx={32} cy={31} r={10.5} fill={NORI} />
        <circle cx={32} cy={31} r={8} fill={RICE} />
        <circle cx={32} cy={31} r={3.8} fill={TUNA} />
      </>
    ),
  },
  // a torii gate with an inari waiting at the end of the trail
  run: {
    bg: '#5BA8D6',
    art: (
      <>
        <path d="M0 52 Q32 42 64 52 L64 64 L0 64 Z" fill="#3E7A4E" />
        <path d="M10 15 Q32 10 54 15 L54 19.5 Q32 15 10 19.5 Z" fill={TUNA} />
        <rect x={15} y={24} width={34} height={3.5} fill={TUNA} />
        <rect x={19} y={17} width={4.5} height={32} fill={TUNA} />
        <rect x={40.5} y={17} width={4.5} height={32} fill={TUNA} />
        <rect x={18} y={46} width={6.5} height={4} rx={1} fill={NORI} />
        <rect x={39.5} y={46} width={6.5} height={4} rx={1} fill={NORI} />
        <path
          d="M32 62 Q27 56 32 51 Q36 47 32 44"
          stroke="#FFFFFF"
          strokeWidth={2}
          strokeDasharray="2 3"
          strokeLinecap="round"
          fill="none"
        />
        <path d="M25 42 Q24 31 32 31 Q40 31 39 42 Q32 45 25 42 Z" fill="#C98A3E" />
        <ellipse cx={32} cy={32.5} rx={6.5} ry={2.2} fill={RICE} />
      </>
    ),
  },
  // the hungry chef, mouth wide open
  raid: {
    bg: '#B23A48',
    art: (
      <>
        <circle cx={32} cy={41} r={15} fill="#FFD9B8" />
        <circle cx={21} cy={19} r={7.5} fill={RICE} />
        <circle cx={32} cy={14} r={9} fill={RICE} />
        <circle cx={43} cy={19} r={7.5} fill={RICE} />
        <rect x={19} y={20} width={26} height={9} rx={2} fill={RICE} stroke="#E8DFCF" />
        <path
          d="M22 34 L29 36.5 M42 34 L35 36.5"
          stroke={NORI}
          strokeWidth={2.2}
          strokeLinecap="round"
        />
        <circle cx={26} cy={40} r={2} fill={NORI} />
        <circle cx={38} cy={40} r={2} fill={NORI} />
        <ellipse cx={32} cy={48} rx={6} ry={4.5} fill="#5A1A22" />
        <ellipse cx={32} cy={50.5} rx={3.5} ry={1.8} fill="#FF8A8A" />
      </>
    ),
  },
  // a rising sun over a black belt's knot
  sensei: {
    bg: '#8C5A3C',
    art: (
      <>
        <circle cx={47} cy={13} r={7} fill={TUNA} />
        <rect x={0} y={24} width={64} height={10} fill={NORI} />
        <path d="M27 35 L12 50 L17 54 L32 37 Z" fill={NORI} />
        <path d="M37 35 L52 50 L47 54 L32 37 Z" fill="#26332C" />
        <rect x={24} y={21} width={16} height={16} rx={4} fill="#26332C" />
        <path d="M14 47.5 L19 51.5 M50 47.5 L45 51.5" stroke="#E9A23B" strokeWidth={2} />
      </>
    ),
  },
  // a horned keycap that is out to get your weak keys
  boss: {
    bg: '#3B2A55',
    art: (
      <>
        <path d="M18 22 Q10 12 15 5 Q19 14 27 17 Z" fill="#F4EBDD" />
        <path d="M46 22 Q54 12 49 5 Q45 14 37 17 Z" fill="#F4EBDD" />
        <rect x={13} y={15} width={38} height={40} rx={8} fill={TUNA} />
        <rect x={16} y={16} width={32} height={32} rx={6} fill="#EF5B6B" />
        <path
          d="M20 25 L29 29 M44 25 L35 29"
          stroke={NORI}
          strokeWidth={2.5}
          strokeLinecap="round"
        />
        <circle cx={25} cy={32} r={2.4} fill="#FFF3B0" />
        <circle cx={39} cy={32} r={2.4} fill="#FFF3B0" />
        <path
          d="M22 41 L26 38 L29 41 L32 38 L35 41 L38 38 L42 41"
          stroke={NORI}
          strokeWidth={2}
          strokeLinejoin="round"
          fill="none"
        />
      </>
    ),
  },
};

export function hasModeLogo(id: string): boolean {
  return id in LOGOS;
}

/** A mode's badge. Decorative: the mode's name is always next to it. */
export function ModeLogo({
  id,
  size = 48,
  className,
}: {
  id: string;
  size?: number;
  className?: string;
}) {
  const clip = useId();
  const logo = LOGOS[id];
  if (!logo) return null;
  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      aria-hidden="true"
      data-mode-logo={id}
      className={className}
    >
      <defs>
        <clipPath id={clip}>
          <rect x={2} y={2} width={60} height={60} rx={16} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clip})`}>
        <rect x={0} y={0} width={64} height={64} fill={logo.bg} />
        {logo.art}
      </g>
      <rect
        x={3}
        y={3}
        width={58}
        height={58}
        rx={15}
        fill="none"
        stroke="#FFFFFF"
        strokeOpacity={0.3}
        strokeWidth={2}
      />
    </svg>
  );
}

export type SenseiMood = 'calm' | 'watching' | 'proud';

const INK = '#1F2A24';

function Eyes({ mood }: { mood: SenseiMood }) {
  if (mood === 'watching') {
    return (
      <>
        <circle cx={22} cy={25} r={2.6} fill={INK} />
        <circle cx={42} cy={25} r={2.6} fill={INK} />
        <path d="M17 19.5 L27 21 M47 19.5 L37 21" stroke={INK} strokeWidth={1.6} />
      </>
    );
  }
  const curve = mood === 'proud' ? -4 : 3;
  return (
    <path
      d={`M18 25 q4 ${curve} 8 0 M38 25 q4 ${curve} 8 0`}
      stroke={INK}
      strokeWidth={2}
      fill="none"
      strokeLinecap="round"
    />
  );
}

/** Sensei: a tamago piece with a headband. */
export function SenseiAvatar({ mood, size = 96 }: { mood: SenseiMood; size?: number }) {
  return (
    <svg
      width={size}
      height={(size * 48) / 64}
      viewBox="0 0 64 48"
      role="img"
      aria-label={`Sensei, ${mood}`}
    >
      <ellipse cx={32} cy={43} rx={30} ry={4.5} fill="#D9D3C7" />
      <rect x={10} y={30} width={44} height={13} rx={6} fill="#FFFDF7" stroke="#E8DFCF" />
      <rect x={8} y={10} width={48} height={26} rx={7} fill="#F6C744" />
      <rect x={8} y={10} width={48} height={5} rx={2.5} fill="#FADB7A" />
      {/* headband with a knot */}
      <rect x={7} y={13} width={50} height={5} fill="#C8403A" />
      <circle cx={32} cy={15.5} r={2} fill="#FFFDF7" />
      <path d="M56 15 L63 9 L61 16 L63 22 Z" fill="#C8403A" />
      <Eyes mood={mood} />
      {/* a long, thin moustache */}
      <path
        d="M32 31 q-6 -3 -12 3 M32 31 q6 -3 12 3"
        stroke="#FFFDF7"
        strokeWidth={2.4}
        fill="none"
        strokeLinecap="round"
      />
      {mood === 'proud' && <path d="M5 6 l2 4 4 2 -4 2 -2 4 -2 -4 -4 -2 4 -2 z" fill="#FF8A6B" />}
    </svg>
  );
}

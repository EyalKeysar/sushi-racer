/** DESIGN §1.1 – salmon nigiri tilted −8° with three speed lines. */
export function LogoIcon({ size = 32 }: { size?: number }) {
  return (
    <svg viewBox="0 0 74 48" width={size * (74 / 64)} height={size * 0.75} aria-hidden="true">
      <rect x={0} y={18} width={10} height={2.5} rx={1.25} fill="var(--sr-primary, #FF7A59)" />
      <rect x={0} y={24} width={7} height={2.5} rx={1.25} fill="var(--sr-primary, #FF7A59)" />
      <rect x={0} y={30} width={12} height={2.5} rx={1.25} fill="var(--sr-primary, #FF7A59)" />
      <g transform="translate(10 0) rotate(-8 32 26)">
        <rect
          x={10}
          y={22}
          width={44}
          height={17}
          rx={8}
          fill="#FFFDF7"
          stroke="#E8DFCF"
          strokeWidth={1}
        />
        <path d="M8 26 Q10 11 32 11 Q54 11 56 26 Q54 31 32 31 Q10 31 8 26 Z" fill="#FF8A65" />
        <path
          d="M19 15 Q23 21 21 29"
          stroke="#FFE3D6"
          strokeWidth={2}
          strokeLinecap="round"
          fill="none"
          opacity={0.8}
        />
        <path
          d="M31 12 Q35 20 33 30"
          stroke="#FFE3D6"
          strokeWidth={2}
          strokeLinecap="round"
          fill="none"
          opacity={0.8}
        />
        <path
          d="M43 14 Q47 21 45 29"
          stroke="#FFE3D6"
          strokeWidth={2}
          strokeLinecap="round"
          fill="none"
          opacity={0.8}
        />
      </g>
    </svg>
  );
}

/** Header logo: icon + wordmark whose "i" dot in "Sushi" is a salmon circle. */
export function Logo() {
  return (
    <span className="flex items-center gap-2">
      <LogoIcon />
      <span className="font-display text-[1.375rem] leading-none font-bold whitespace-nowrap text-text max-[399px]:hidden">
        Sush
        <span className="relative inline-block">
          ı
          <span className="absolute top-[0.05em] left-1/2 h-[0.22em] w-[0.22em] -translate-x-1/2 rounded-full bg-primary" />
        </span>{' '}
        Racer
      </span>
    </span>
  );
}

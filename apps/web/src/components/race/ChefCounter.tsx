import type { CSSProperties } from 'react';

export interface ChefCounterProps {
  /** someone has reached the counter */
  celebrating?: boolean;
}

/** DESIGN §6.1 – wooden counter spanning all lanes, with a noren curtain and warm kitchen steam. */
export function ChefCounter({ celebrating = false }: ChefCounterProps) {
  return (
    <div
      aria-hidden="true"
      className="relative h-full min-h-[56px] overflow-hidden rounded-r-lg border-l-4 border-wood-dark bg-wood"
    >
      {[0.3, 0.55, 0.8].map((y) => (
        <div
          key={y}
          className="absolute inset-x-0 h-px bg-wood-dark opacity-40"
          style={{ top: `${y * 100}%` }}
        />
      ))}
      <div className="absolute inset-x-0 top-0 h-1 bg-wood-dark" />
      {/* subtle rising steam wisps from the sushi bar */}
      <svg
        viewBox="0 0 48 64"
        className="pointer-events-none absolute inset-x-0 bottom-2 mx-auto h-12 w-10 opacity-70"
      >
        {[
          { x: 14, delay: '0s' },
          { x: 24, delay: '0.9s' },
          { x: 34, delay: '1.8s' },
        ].map((s) => (
          <path
            key={s.x}
            d={`M${s.x} 52 Q${s.x - 4} 40 ${s.x} 30 Q${s.x + 4} 20 ${s.x} 10`}
            fill="none"
            stroke="#FFFDF7"
            strokeWidth={2}
            strokeLinecap="round"
            className="counter-steam"
            style={{ '--steam-delay': s.delay } as CSSProperties}
          />
        ))}
      </svg>
      <div className="absolute top-1 left-1/2 flex -translate-x-1/2 gap-[2px]">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="noren-flap noren-ambient relative h-[18px] w-[20px] rounded-b-sm bg-noren"
            style={{ '--noren-delay': `${i * 0.25}s` } as CSSProperties}
          >
            {i === 1 && (
              <div
                className={`absolute top-[5px] left-1/2 h-2 w-2 -translate-x-1/2 rounded-full ${
                  celebrating ? 'sushi-sparkle bg-[#FFD600]' : 'bg-white'
                }`}
              />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { PLATE_RIMS, type SushiKind } from '@sushi/shared';
import type { SushiMood } from '../sushi/parts';
import { Sushi } from '../sushi/Sushi';
import { TrailArt } from '../sushi/TrailArt';
import { useElementWidth } from '../../hooks/useElementWidth';
import { useReducedMotion } from '../../hooks/useMediaQuery';
import { ChefCounter } from './ChefCounter';
import { sushiX } from './Lane';

const LANES: Array<{
  kind: SushiKind;
  loopMs: number;
  still: number;
  mood: SushiMood;
  turbo?: boolean;
  cheer: string;
}> = [
  { kind: 'salmon-nigiri', loopMs: 8000, still: 20, mood: 'focused', cheer: 'Let’s roll!' },
  { kind: 'tamago', loopMs: 6000, still: 50, mood: 'celebrate', cheer: 'Sweet!' },
  { kind: 'ebi-nigiri', loopMs: 4500, still: 80, mood: 'hype', turbo: true, cheer: 'Zoom!' },
];

/** DESIGN §4.1 – decorative 3-lane belt on the home hero. */
export function HeroBelt() {
  const reduced = useReducedMotion();
  const [ref, width] = useElementWidth<HTMLDivElement>();
  const [t, setT] = useState(0);

  useEffect(() => {
    if (reduced) return;
    let raf = 0;
    const start = performance.now();
    const loop = (now: number) => {
      setT(now - start);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [reduced]);

  const activeCheer = reduced ? -1 : Math.floor(t / 2800) % LANES.length;

  return (
    <div
      aria-hidden="true"
      className="grid grid-cols-[1fr_3.5rem] gap-y-2 rounded-xl border border-border bg-surface p-3 shadow-card"
    >
      <div ref={ref} className="col-start-1 row-start-1 h-0" />
      <div className="col-start-2 row-span-3 row-start-1">
        <ChefCounter />
      </div>
      {LANES.map((lane, i) => {
        const pct = reduced ? lane.still : ((t % lane.loopMs) / lane.loopMs) * 100;
        const showBubble = activeCheer === i && pct > 18 && pct < 78;
        return (
          <div key={lane.kind} className="relative h-14" style={{ gridColumn: 1, gridRow: i + 1 }}>
            <div
              className={`belt absolute inset-x-0 top-[10px] h-9 rounded-[6px] border-y-[3px] border-belt-edge bg-belt ${reduced ? '' : 'belt-move belt-fast'}`}
            />
            <div
              className="absolute top-[2px] left-0 z-10"
              style={{ transform: `translateX(${sushiX(pct, width, false)}px)` }}
            >
              {showBubble && (
                <span className="place-pop absolute bottom-full left-1/2 z-20 -translate-x-1/2 rounded-full border border-border bg-surface px-2 py-0.5 text-xs font-medium whitespace-nowrap text-text shadow-card">
                  {lane.cheer}
                </span>
              )}
              <div
                className={`relative ${reduced ? '' : lane.turbo ? 'sushi-turbo' : 'sushi-race'}`}
              >
                {!reduced && lane.turbo && (
                  <TrailArt kind="stars" className="absolute top-1 right-[calc(100%-6px)]" />
                )}
                <Sushi
                  kind={lane.kind}
                  rim={PLATE_RIMS[i] ?? PLATE_RIMS[0]}
                  mood={lane.mood}
                  size={56}
                  decorative
                />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

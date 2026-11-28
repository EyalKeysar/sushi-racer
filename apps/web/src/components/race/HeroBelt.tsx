import { useEffect, useState } from 'react';
import { PLATE_RIMS, type SushiKind } from '@sushi/shared';
import { Sushi } from '../sushi/Sushi';
import { useElementWidth } from '../../hooks/useElementWidth';
import { useReducedMotion } from '../../hooks/useMediaQuery';
import { ChefCounter } from './ChefCounter';
import { sushiX } from './Lane';

const LANES: Array<{ kind: SushiKind; loopMs: number; still: number }> = [
  { kind: 'salmon-nigiri', loopMs: 8000, still: 20 },
  { kind: 'tamago', loopMs: 6000, still: 50 },
  { kind: 'tuna-maki', loopMs: 4500, still: 80 },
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
        return (
          <div key={lane.kind} className="relative h-14" style={{ gridColumn: 1, gridRow: i + 1 }}>
            <div
              className={`belt absolute inset-x-0 top-[10px] h-9 rounded-[6px] border-y-[3px] border-belt-edge bg-belt ${reduced ? '' : 'belt-move belt-fast'}`}
            />
            <div
              className="absolute top-[2px] left-0"
              style={{ transform: `translateX(${sushiX(pct, width, false)}px)` }}
            >
              <Sushi kind={lane.kind} rim={PLATE_RIMS[i] ?? PLATE_RIMS[0]} size={56} decorative />
            </div>
          </div>
        );
      })}
    </div>
  );
}

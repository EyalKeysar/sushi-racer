import { useEffect, useState } from 'react';

/** ms left until a local (Date.now-based) timestamp, updated every animation frame. */
export function useCountdown(targetLocalMs: number | null): number {
  const [left, setLeft] = useState(() =>
    targetLocalMs === null ? 0 : Math.max(0, targetLocalMs - Date.now()),
  );
  useEffect(() => {
    if (targetLocalMs === null) {
      setLeft(0);
      return;
    }
    let raf = 0;
    const tick = () => {
      const ms = Math.max(0, targetLocalMs - Date.now());
      setLeft(ms);
      if (ms > 0) raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [targetLocalMs]);
  return left;
}

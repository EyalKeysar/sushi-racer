import { useEffect, useState } from 'react';

/** ms elapsed since a performance.now() origin; ticks every 100 ms while running. */
export function useElapsed(perfOrigin: number | null, running: boolean): number {
  const [now, setNow] = useState(() => performance.now());
  useEffect(() => {
    if (!running) return;
    setNow(performance.now());
    const id = setInterval(() => setNow(performance.now()), 100);
    return () => clearInterval(id);
  }, [running]);
  return perfOrigin === null ? 0 : Math.max(0, now - perfOrigin);
}

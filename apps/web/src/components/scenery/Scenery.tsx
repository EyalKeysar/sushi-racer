import { lazy, Suspense } from 'react';
import { useWorldSpec } from '../../context/PrefsContext';

/** not part of the first download: classic never needs it */
const SceneryLayer = lazy(() =>
  import('./SceneryLayer').then((m) => ({ default: m.SceneryLayer })),
);

/** The world behind the page. Decoration only: it takes no clicks and says nothing. */
export function Scenery() {
  const spec = useWorldSpec();
  if (!spec) return null;
  return (
    <div
      aria-hidden="true"
      data-testid="scenery"
      data-scene={spec.scenery}
      className="scenery pointer-events-none fixed inset-0 -z-10 overflow-hidden"
    >
      <Suspense>
        <SceneryLayer spec={spec} />
      </Suspense>
    </div>
  );
}

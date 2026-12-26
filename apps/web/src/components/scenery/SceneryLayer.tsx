import { lazy, Suspense } from 'react';
import type { ThemeSpec } from '@sushi/shared';
import { Particles } from './Particles';

/** each scene is its own file: a visit downloads only the world it shows */
const SCENES = {
  neon: lazy(() => import('./NeonScenery').then((m) => ({ default: m.NeonScenery }))),
  woodblock: lazy(() =>
    import('./WoodblockScenery').then((m) => ({ default: m.WoodblockScenery })),
  ),
  pixel: lazy(() => import('./PixelScenery').then((m) => ({ default: m.PixelScenery }))),
  sea: lazy(() => import('./SeaScenery').then((m) => ({ default: m.SeaScenery }))),
  space: lazy(() => import('./SpaceScenery').then((m) => ({ default: m.SpaceScenery }))),
  terminal: lazy(() => import('./TerminalScenery').then((m) => ({ default: m.TerminalScenery }))),
  onsen: lazy(() => import('./OnsenScenery').then((m) => ({ default: m.OnsenScenery }))),
  volcano: lazy(() => import('./VolcanoScenery').then((m) => ({ default: m.VolcanoScenery }))),
  lanterns: lazy(() => import('./LanternScenery').then((m) => ({ default: m.LanternScenery }))),
  temple: lazy(() => import('./TempleScenery').then((m) => ({ default: m.TempleScenery }))),
} satisfies Record<Exclude<ThemeSpec['scenery'], 'none'>, unknown>;

/** The drawing and the particles of one world. */
export function SceneryLayer({ spec }: { spec: ThemeSpec }) {
  const Scene = spec.scenery === 'none' ? null : SCENES[spec.scenery];
  return (
    <>
      {Scene && (
        <svg
          viewBox="0 0 1200 600"
          preserveAspectRatio="xMidYMax slice"
          // as wide as the window; light and smoke may reach past the top
          className="absolute bottom-0 left-0 h-auto min-h-[45vh] w-full overflow-visible"
          focusable="false"
        >
          <Suspense>
            <Scene />
          </Suspense>
        </svg>
      )}
      <div className="scenery-wash" />
      {spec.particles !== 'none' && <Particles kind={spec.particles} />}
    </>
  );
}

import type { ComponentType } from 'react';
import type { ThemeSpec } from '@sushi/shared';
import { useWorldSpec } from '../../context/PrefsContext';
import { LanternScenery } from './LanternScenery';
import { NeonScenery } from './NeonScenery';
import { OnsenScenery } from './OnsenScenery';
import { Particles } from './Particles';
import { PixelScenery } from './PixelScenery';
import { SeaScenery } from './SeaScenery';
import { SpaceScenery } from './SpaceScenery';
import { TempleScenery } from './TempleScenery';
import { TerminalScenery } from './TerminalScenery';
import { VolcanoScenery } from './VolcanoScenery';
import { WoodblockScenery } from './WoodblockScenery';

const SCENES: Record<Exclude<ThemeSpec['scenery'], 'none'>, ComponentType> = {
  neon: NeonScenery,
  woodblock: WoodblockScenery,
  pixel: PixelScenery,
  sea: SeaScenery,
  space: SpaceScenery,
  terminal: TerminalScenery,
  onsen: OnsenScenery,
  volcano: VolcanoScenery,
  lanterns: LanternScenery,
  temple: TempleScenery,
};

/** The world behind the page. Decoration only: it takes no clicks and says nothing. */
export function Scenery() {
  const spec = useWorldSpec();
  if (!spec) return null;
  const Scene = spec.scenery === 'none' ? null : SCENES[spec.scenery];
  return (
    <div
      aria-hidden="true"
      data-testid="scenery"
      data-scene={spec.scenery}
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
    >
      {Scene && (
        <svg
          viewBox="0 0 1200 600"
          preserveAspectRatio="xMidYMax slice"
          // as wide as the window, so what stands at the edges stays in sight
          className="absolute bottom-0 left-0 h-auto min-h-[45vh] w-full"
          focusable="false"
        >
          <Scene />
        </svg>
      )}
      {spec.particles !== 'none' && <Particles kind={spec.particles} />}
    </div>
  );
}

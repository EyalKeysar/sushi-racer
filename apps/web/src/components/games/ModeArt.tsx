import { SCENES_A, type ModeScene } from './modeScenesA';
import { SCENES_B } from './modeScenesB';

const SCENES: Record<string, ModeScene> = { ...SCENES_A, ...SCENES_B };
const FALLBACK: ModeScene = SCENES_A.public ?? { bg: 'from-surface-2 to-surface', art: null };

/** Playful animated illustrated banner for each game mode card. */
export function ModeArt({ id, compact = false }: { id: string; compact?: boolean }) {
  const scene = SCENES[id] ?? FALLBACK;
  return (
    <div
      aria-hidden="true"
      className={`relative w-full overflow-hidden bg-gradient-to-br ${scene.bg} ${
        compact ? 'h-24' : 'h-28'
      }`}
    >
      <svg
        viewBox="0 0 220 96"
        className="menu-art-scene h-full w-full"
        preserveAspectRatio="xMidYMid slice"
      >
        {scene.art}
      </svg>
    </div>
  );
}

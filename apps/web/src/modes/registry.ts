import type { GameKind, SushiKind } from '@sushi/shared';
import { formatDuration } from '../lib/format';

export type ModeGroup = 'race' | 'solo' | 'coop' | 'training';

/** A scored game: its card shows the player's best (R26). */
export interface ModeBest {
  game: GameKind;
  format: (score: number) => string;
}

export interface ModeDef {
  id: string;
  name: string;
  description: string;
  to: string;
  group: ModeGroup;
  /** the sushi drawn on its card */
  art: SushiKind;
  /** games with a real score (not just won or lost) show your best */
  best?: ModeBest;
  /** the page also offers to join by code: where a code leads */
  join?: { basePath: string; label: string };
}

/** Every way to play, listed on the Play page in this order. Adding a mode means one entry here. */
export const MODES: readonly ModeDef[] = [
  {
    id: 'public',
    name: 'Public race',
    description: 'Race others now. Bots fill empty seats.',
    to: '/race',
    group: 'race',
    art: 'salmon-nigiri',
  },
  {
    id: 'practice',
    name: 'Practice',
    description: 'Just you and the belt.',
    to: '/practice',
    group: 'solo',
    art: 'tamago',
  },
  {
    id: 'daily',
    name: 'Daily Special',
    description: 'One shared passage a day. One try.',
    to: '/daily',
    group: 'solo',
    art: 'ebi-nigiri',
  },
  {
    id: 'endless',
    name: 'Endless Belt',
    description: "Type to stay ahead of the chef's chopsticks.",
    to: '/endless',
    group: 'solo',
    art: 'unagi-nigiri',
    best: { game: 'ENDLESS', format: (seconds) => formatDuration(seconds * 1000) },
  },
  {
    id: 'code',
    name: 'Code Kitchen',
    description: 'Type real code: Python, JavaScript or C.',
    to: '/practice?mode=code',
    group: 'solo',
    art: 'kappa-maki',
  },
  {
    id: 'defense',
    name: 'Belt Defense',
    description: 'Serve the customers by typing, and build towers.',
    to: '/defense',
    group: 'solo',
    art: 'tuna-maki',
    best: { game: 'DEFENSE', format: (waves) => `${waves} ${waves === 1 ? 'wave' : 'waves'}` },
  },
  {
    id: 'run',
    name: 'Sushi Run',
    description: 'A campaign of encounters, relics and bosses.',
    to: '/run',
    group: 'solo',
    art: 'inari',
  },
  {
    id: 'raid',
    name: 'Hungry Chef (co-op)',
    description: 'Feed the boss together, and rescue each other.',
    to: '/raid',
    group: 'coop',
    art: 'ikura-gunkan',
    join: { basePath: '/raid', label: 'Have a raid code?' },
  },
  {
    id: 'sensei',
    name: "Sensei's Dojo",
    description: 'A coach finds your weak keys and drills them.',
    to: '/sensei',
    group: 'training',
    art: 'tamago',
  },
  {
    id: 'boss',
    name: 'Weakness Boss',
    description: 'Fight a boss built from your own weak keys.',
    to: '/boss',
    group: 'training',
    art: 'unagi-nigiri',
  },
];

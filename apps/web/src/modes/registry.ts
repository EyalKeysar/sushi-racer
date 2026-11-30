export type ModeGroup = 'race' | 'solo' | 'coop' | 'training';

export interface ModeDef {
  id: string;
  name: string;
  description: string;
  to: string;
  group: ModeGroup;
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
  },
  {
    id: 'practice',
    name: 'Practice',
    description: 'Just you and the belt.',
    to: '/practice',
    group: 'solo',
  },
  {
    id: 'daily',
    name: 'Daily Special',
    description: 'One shared passage a day. One try.',
    to: '/daily',
    group: 'solo',
  },
  {
    id: 'endless',
    name: 'Endless Belt',
    description: "Type to stay ahead of the chef's chopsticks.",
    to: '/endless',
    group: 'solo',
  },
  {
    id: 'code',
    name: 'Code Kitchen',
    description: 'Type real code: Python, JavaScript or C.',
    to: '/practice?mode=code',
    group: 'solo',
  },
  {
    id: 'defense',
    name: 'Belt Defense',
    description: 'Serve the customers by typing, and build towers.',
    to: '/defense',
    group: 'solo',
  },
  {
    id: 'run',
    name: 'Sushi Run',
    description: 'A campaign of encounters, relics and bosses.',
    to: '/run',
    group: 'solo',
  },
  {
    id: 'raid',
    name: 'Hungry Chef (co-op)',
    description: 'Feed the boss together, and rescue each other.',
    to: '/raid',
    group: 'coop',
    join: { basePath: '/raid', label: 'Have a raid code?' },
  },
  {
    id: 'sensei',
    name: "Sensei's Dojo",
    description: 'A coach finds your weak keys and drills them.',
    to: '/sensei',
    group: 'training',
  },
  {
    id: 'boss',
    name: 'Weakness Boss',
    description: 'Fight a boss built from your own weak keys.',
    to: '/boss',
    group: 'training',
  },
];

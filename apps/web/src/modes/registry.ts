export type ModeGroup = 'race' | 'solo' | 'coop' | 'training';

export interface ModeDef {
  id: string;
  name: string;
  description: string;
  to: string;
  group: ModeGroup;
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
];

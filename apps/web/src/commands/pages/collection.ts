import {
  ACHIEVEMENTS,
  COSMETIC_SLOTS,
  cosmeticName,
  SLOT_ITEMS,
  SLOT_NAMES,
  unlockedBy,
  type CosmeticSlot,
  type Loadout,
} from '@sushi/shared';
import { reveal } from '../page';
import type { Command } from '../types';

/** every item, with its slot: item names are unique across slots */
const ITEMS = COSMETIC_SLOTS.flatMap((slot) =>
  SLOT_ITEMS[slot].map((item) => ({ slot, item: item as string })),
);

export interface WardrobeCommandDeps {
  account: boolean;
  /** achievement ids you have, or null while loading */
  unlocked: ReadonlySet<string> | null;
  loadout: Loadout;
  /** shows and saves a loadout, as choosing and pressing Save do */
  apply: (loadout: Loadout) => Promise<void>;
}

/** `loadout` with the slot set to the item, or emptied */
export function wear(loadout: Loadout, slot: CosmeticSlot, item: string | null): Loadout {
  const next: Record<string, string> = { ...loadout };
  if (item === null) delete next[slot];
  else next[slot] = item;
  return next as Loadout;
}

/** The wardrobe's commands: wearing an item saves it at once. */
export function wardrobeCommands(d: WardrobeCommandDeps): Command[] {
  const guest = () => (d.account ? null : { error: 'Log in to wear items.' });
  return [
    {
      id: 'wear',
      words: ['wear'],
      summary: 'Put an item on, and save',
      group: 'page',
      args: [
        {
          name: 'item',
          kind: 'choice',
          choices: () =>
            ITEMS.map(({ slot, item }) => ({
              value: item,
              summary: `${SLOT_NAMES[slot]}: ${cosmeticName(item)}`,
            })),
        },
      ],
      run: async ({ item }) => {
        const found = ITEMS.find((i) => i.item === item);
        if (!found) return { error: `There is no ${String(item)}.` };
        const refused = guest();
        if (refused) return refused;
        const achievement = unlockedBy(found.slot, found.item);
        if (achievement && !d.unlocked?.has(achievement.id)) {
          return {
            error: `${cosmeticName(found.item)} is locked. Earn “${achievement.name}” first.`,
          };
        }
        await d.apply(wear(d.loadout, found.slot, found.item));
        return { message: `Wearing ${cosmeticName(found.item)}. Saved.` };
      },
    },
    {
      id: 'remove',
      words: ['remove'],
      summary: 'Take off what is in a slot, and save',
      group: 'page',
      args: [
        {
          name: 'slot',
          kind: 'choice',
          choices: () => COSMETIC_SLOTS.map((s) => ({ value: s, summary: SLOT_NAMES[s] })),
        },
      ],
      run: async ({ slot }) => {
        const refused = guest();
        if (refused) return refused;
        const s = slot as CosmeticSlot;
        if (!d.loadout[s]) return { message: `Nothing to take off: no ${SLOT_NAMES[s]} on.` };
        await d.apply(wear(d.loadout, s, null));
        return { message: `${SLOT_NAMES[s]} taken off. Saved.` };
      },
    },
  ];
}

/** the id of an achievement's card on the achievements page */
export const achievementCardId = (id: string) => `achievement-${id}`;

/** `show <achievement>`: scrolls to its card and says how far you are */
export function achievementCommands(progress: (id: string) => string): Command[] {
  return [
    {
      id: 'show',
      words: ['show'],
      summary: 'Find an achievement',
      group: 'page',
      args: [
        {
          name: 'achievement',
          kind: 'choice',
          choices: () => ACHIEVEMENTS.map((a) => ({ value: a.id, summary: a.name })),
        },
      ],
      run: ({ achievement }) => {
        const a = ACHIEVEMENTS.find((x) => x.id === achievement);
        if (!a) return { error: 'There is no such achievement.' };
        reveal(achievementCardId(a.id));
        return { message: `${a.name}: ${a.description}. ${progress(a.id)}` };
      },
    },
  ];
}

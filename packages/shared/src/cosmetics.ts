import { ACHIEVEMENTS } from './achievements';

/** What you can wear. Each item is the reward of one achievement. */

export const SKINS = [
  'dragon-roll',
  'rainbow-nigiri',
  'flame-tuna',
  'ghost-nigiri',
  'shadow-roll',
  'golden-gunkan',
  'chef-special',
  'crystal-nigiri',
  'onigiri',
  'temaki',
] as const;
export type Skin = (typeof SKINS)[number];

export const ACCESSORIES = ['chef-hat', 'headband', 'crown', 'bow', 'sakura-pin'] as const;
export type Accessory = (typeof ACCESSORIES)[number];

export const PLATES = ['green', 'pearl', 'jade', 'sky', 'copper'] as const;
export type Plate = (typeof PLATES)[number];
/** plate rim colours */
export const PLATE_COLORS: Record<Plate, string> = {
  green: '#4caf50',
  pearl: '#e8e4f0',
  jade: '#00a86b',
  sky: '#64b5f6',
  copper: '#b87333',
};

export const BELTS = ['red', 'gold', 'sakura', 'terminal', 'ocean', 'black'] as const;
export type Belt = (typeof BELTS)[number];
/** the belt's background in your lane */
export const BELT_COLORS: Record<Belt, string> = {
  red: '#9e2b2b',
  gold: '#b8860b',
  sakura: '#c76b8f',
  terminal: '#0f5f2c',
  ocean: '#1f5f8b',
  black: '#1c1c22',
};

export const TRAILS = ['lightning', 'rocket', 'stars', 'comet', 'embers', 'bubbles'] as const;
export type Trail = (typeof TRAILS)[number];

export interface Loadout {
  skin?: Skin;
  accessory?: Accessory;
  plate?: Plate;
  belt?: Belt;
  trail?: Trail;
}

export type CosmeticSlot = keyof Loadout;

/** what each slot can hold, in the order the wardrobe shows them */
export const SLOT_ITEMS: { [S in CosmeticSlot]: readonly NonNullable<Loadout[S]>[] } = {
  skin: SKINS,
  accessory: ACCESSORIES,
  plate: PLATES,
  belt: BELTS,
  trail: TRAILS,
};

export const COSMETIC_SLOTS = Object.keys(SLOT_ITEMS) as CosmeticSlot[];

export const SLOT_NAMES: Record<CosmeticSlot, string> = {
  skin: 'Sushi',
  accessory: 'Accessory',
  plate: 'Plate',
  belt: 'Belt',
  trail: 'Trail',
};

/** "dragon-roll" → "Dragon roll" */
export function cosmeticName(item: string): string {
  const words = item.replace(/-/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** The achievement that unlocks an item, if any does. */
export function unlockedBy(slot: CosmeticSlot, item: string) {
  return ACHIEVEMENTS.find((a) => a.reward === `${slot}:${item}`) ?? null;
}

/** Keeps the slots and items that exist; everything else is dropped. */
export function parseLoadout(value: unknown): Loadout {
  if (typeof value !== 'object' || value === null) return {};
  const raw = value as Record<string, unknown>;
  return Object.fromEntries(
    COSMETIC_SLOTS.flatMap((slot) => {
      const item = raw[slot];
      const known = (SLOT_ITEMS[slot] as readonly string[]).includes(item as string);
      return known ? [[slot, item]] : [];
    }),
  ) as Loadout;
}

/** Whether every item in the loadout has been unlocked. */
export function canEquip(loadout: Loadout, unlockedIds: readonly string[]): boolean {
  return COSMETIC_SLOTS.every((slot) => {
    const item = loadout[slot];
    if (item === undefined) return true;
    const achievement = unlockedBy(slot, item);
    return achievement !== null && unlockedIds.includes(achievement.id);
  });
}

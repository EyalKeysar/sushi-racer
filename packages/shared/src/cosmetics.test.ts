import { describe, expect, it } from 'vitest';
import { ACHIEVEMENTS } from './achievements';
import {
  BELT_COLORS,
  canEquip,
  cosmeticName,
  COSMETIC_SLOTS,
  parseLoadout,
  PLATE_COLORS,
  SLOT_ITEMS,
  unlockedBy,
} from './cosmetics';

describe('cosmetics', () => {
  it('has an item for every reward except the emotes, and the other way round', () => {
    const rewards = ACHIEVEMENTS.map((a) => a.reward).filter((r) => !r.startsWith('emote:'));
    const items = COSMETIC_SLOTS.flatMap((slot) => SLOT_ITEMS[slot].map((i) => `${slot}:${i}`));
    expect(items.sort()).toEqual(rewards.sort());
    for (const item of SLOT_ITEMS.plate) expect(PLATE_COLORS[item]).toMatch(/^#/);
    for (const item of SLOT_ITEMS.belt) expect(BELT_COLORS[item]).toMatch(/^#/);
  });

  it('keeps only what exists', () => {
    expect(parseLoadout({ skin: 'flame-tuna', plate: 'gold', hat: 'x', trail: 3 })).toEqual({
      skin: 'flame-tuna',
    });
    expect(parseLoadout(null)).toEqual({});
    expect(parseLoadout('skin')).toEqual({});
  });

  it('allows only unlocked items', () => {
    expect(canEquip({}, [])).toBe(true);
    expect(canEquip({ skin: 'dragon-roll' }, [])).toBe(false);
    expect(canEquip({ skin: 'dragon-roll' }, ['quick-roll'])).toBe(true);
    expect(canEquip({ skin: 'dragon-roll', plate: 'green' }, ['quick-roll'])).toBe(false);
    expect(unlockedBy('accessory', 'crown')?.id).toBe('omakase');
    expect(cosmeticName('chef-hat')).toBe('Chef hat');
  });
});

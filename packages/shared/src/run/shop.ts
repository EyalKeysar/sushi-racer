import { addRelic, heal, removeRelic } from './player';
import { maxFreshness, product, RELICS } from './relics';
import type { RelicId, RunState, ShopItem } from './types';

/** The shop: three offers, each once per visit. */

const PRICES: Record<ShopItem, number> = { relic: 60, heal: 30, cleanse: 40 };
export const SHOP_HEAL = 30;

export const shopPrice = (item: ShopItem, relics: readonly RelicId[]) =>
  Math.round(PRICES[item] * product(relics, 'prices'));

export const curses = (relics: readonly RelicId[]) => relics.filter((id) => RELICS[id].curse);

/** Whether this can be bought now (for `cleanse`: any curse, or the one named). */
export function canBuy(s: RunState, item: ShopItem, curse?: RelicId): boolean {
  const { shop } = s;
  if (s.phase !== 'SHOP' || !shop || s.coins < shopPrice(item, s.relics)) return false;
  if (item === 'relic') return !shop.relicBought && shop.relic !== null;
  if (item === 'heal') return !shop.healed && s.freshness < maxFreshness(s.relics);
  const held = curses(s.relics);
  return !shop.cleansed && (curse === undefined ? held.length > 0 : held.includes(curse));
}

export function buy(s: RunState, item: ShopItem, curse?: RelicId): RunState {
  const { shop } = s;
  if (!shop || !canBuy(s, item, curse)) return s;
  const paid = { ...s, coins: s.coins - shopPrice(item, s.relics) };
  if (item === 'relic') {
    return addRelic({ ...paid, shop: { ...shop, relicBought: true } }, shop.relic as RelicId);
  }
  if (item === 'heal') return heal({ ...paid, shop: { ...shop, healed: true } }, SHOP_HEAL);
  const gone = curse ?? (curses(s.relics)[0] as RelicId);
  return removeRelic({ ...paid, shop: { ...shop, cleansed: true } }, gone);
}

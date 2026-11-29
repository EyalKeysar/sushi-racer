import { ACHIEVEMENTS } from './achievements';

/** Quick reactions in a race. The first eight have shortcuts; the rest are unlocked. */

export interface Emote {
  id: string;
  text: string;
}

export const EMOTES: readonly Emote[] = [
  { id: 'hi', text: '👋 Hi!' },
  { id: 'slow', text: 'Too slow, tuna!' },
  { id: 'rice', text: 'Rice to meet you' },
  { id: 'roll', text: 'On a roll!' },
  { id: 'wasabi', text: 'Wasabi?!' },
  { id: 'gg', text: 'Good game' },
  { id: 'kiss', text: "Chef's kiss" },
  { id: 'again', text: 'Rematch?' },
  { id: 'too-easy', text: 'Too easy.' },
  { id: 'got-you', text: 'I got you!' },
];

export const EMOTE_SHORTCUTS = 8;
export const EMOTE_COOLDOWN_MS = 2000;
export const EMOTE_SHOW_MS = 2000;
export const BOT_EMOTE_CHANCE = 0.3;

export const emoteById = (id: string) => EMOTES.find((e) => e.id === id) ?? null;

/** the achievement that unlocks an emote; null for the ones everybody has */
export const emoteAchievement = (id: string) =>
  ACHIEVEMENTS.find((a) => a.reward === `emote:${id}`) ?? null;

/** Whether someone with these unlocks may send this emote. */
export function canEmote(id: string, unlockedIds: readonly string[]): boolean {
  if (!emoteById(id)) return false;
  const needed = emoteAchievement(id);
  return needed === null || unlockedIds.includes(needed.id);
}

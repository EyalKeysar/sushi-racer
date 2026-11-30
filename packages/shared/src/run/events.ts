import type { Rng } from '../rng';
import { addRelic, gain, hurt, heal } from './player';
import { drawRelics } from './relics';
import type { MysteryId, RunState } from './types';

/** Mystery nodes: each offers two choices. */

export interface MysteryChoice {
  label: string;
  /** whether it can be picked now */
  possible?: (s: RunState) => boolean;
  apply: (s: RunState, rng: Rng) => RunState;
}

export interface Mystery {
  title: string;
  story: string;
  choices: [MysteryChoice, MysteryChoice];
}

export const SAUCE_PRICE = 25;

export const MYSTERIES: Record<MysteryId, Mystery> = {
  box: {
    title: 'Mystery box',
    story: 'A lacquered box sits on the belt. It rattles.',
    choices: [
      {
        label: 'Open it: 80 coins and a curse',
        apply: (s, rng) => {
          const [curse] = drawRelics(rng, s.relics, 1, true);
          return gain(curse ? addRelic(s, curse) : s, 80);
        },
      },
      { label: 'Leave it alone', apply: (s) => s },
    ],
  },
  chef: {
    title: 'Old chef',
    story: 'An old chef offers to teach you, if you will sweat for it.',
    choices: [
      {
        label: 'Train: lose 15 freshness, gain a relic',
        apply: (s, rng) => {
          const [relic] = drawRelics(rng, s.relics, 1);
          const tired = hurt(s, 15);
          return relic ? addRelic(tired, relic) : tired;
        },
      },
      { label: 'Wash their dishes: 20 coins', apply: (s) => gain(s, 20) },
    ],
  },
  sauce: {
    title: 'Spilled sauce',
    story: 'You slip on a puddle of soy sauce.',
    choices: [
      {
        label: `Buy a towel (${SAUCE_PRICE} coins): 20 freshness`,
        possible: (s) => s.coins >= SAUCE_PRICE,
        apply: (s) => heal({ ...s, coins: s.coins - SAUCE_PRICE }, 20),
      },
      { label: 'Shake it off: lose 10 freshness', apply: (s) => hurt(s, 10) },
    ],
  },
  fortune: {
    title: 'Fortune roll',
    story: 'A fortune teller offers you a roll with something inside.',
    choices: [
      {
        label: 'Bite: 60 coins, or lose 20 freshness',
        apply: (s, rng) => (rng.next() < 0.5 ? gain(s, 60) : hurt(s, 20)),
      },
      { label: 'Eat the rice only: 10 freshness', apply: (s) => heal(s, 10) },
    ],
  },
};

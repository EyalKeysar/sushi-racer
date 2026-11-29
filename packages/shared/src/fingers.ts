import type { KeyAggregate } from './keyStats';

/** Which finger types which key, for standard touch typing on a QWERTY (US) keyboard. */

/** left/right × pinky, ring, middle, index, thumb */
export const FINGERS = ['LP', 'LR', 'LM', 'LI', 'LT', 'RT', 'RI', 'RM', 'RR', 'RP'] as const;
export type Finger = (typeof FINGERS)[number];

export const FINGER_NAMES: Record<Finger, string> = {
  LP: 'Left pinky',
  LR: 'Left ring',
  LM: 'Left middle',
  LI: 'Left index',
  LT: 'Left thumb',
  RT: 'Right thumb',
  RI: 'Right index',
  RM: 'Right middle',
  RR: 'Right ring',
  RP: 'Right pinky',
};

const KEYS: Partial<Record<Finger, string>> = {
  LP: '`1qaz',
  LR: '2wsx',
  LM: '3edc',
  LI: '45rtfgvb',
  RI: '67yuhjnm',
  RM: '8ik,',
  RR: '9ol.',
  RP: "0-=p[]\\;'/\n",
};

const BY_KEY = new Map<string, Finger>(
  Object.entries(KEYS).flatMap(([finger, keys]) =>
    [...keys].map((key): [string, Finger] => [key, finger as Finger]),
  ),
);
BY_KEY.set('space', 'RT');
BY_KEY.set(' ', 'RT');

/** The finger for an unshifted key name (`keyFor` of a character), or null if unknown. */
export function fingerOf(key: string): Finger | null {
  return BY_KEY.get(key) ?? null;
}

const SHIFTED = /^[A-Z~!@#$%^&*()_+{}|:"<>?]$/;

/** The fingers for a character: its key, and for shifted ones also the opposite pinky. */
export function fingersFor(char: string, keyOf: (char: string) => string): Finger[] {
  const finger = fingerOf(keyOf(char));
  if (!finger) return [];
  if (!SHIFTED.test(char)) return [finger];
  return [finger, finger.startsWith('L') ? 'RP' : 'LP'];
}

export interface FingerStat {
  attempts: number;
  errorPct: number;
  /** null if the finger has no timings */
  avgMs: number | null;
}

/** Totals per finger from the typing history's single keys (pairs are ignored). */
export function fingerStats(
  items: KeyAggregate[],
  keyOf: (char: string) => string,
): Record<Finger, FingerStat> {
  const sums = new Map(FINGERS.map((f) => [f, { attempts: 0, errors: 0, totalMs: 0, samples: 0 }]));
  for (const item of items) {
    if (item.item.length !== 1) continue;
    const finger = fingerOf(keyOf(item.item));
    const sum = finger && sums.get(finger);
    if (!sum) continue;
    sum.attempts += item.attempts;
    sum.errors += item.errors;
    sum.totalMs += item.totalMs;
    sum.samples += item.samples;
  }
  return Object.fromEntries(
    [...sums].map(([finger, s]) => [
      finger,
      {
        attempts: s.attempts,
        errorPct: s.attempts > 0 ? (s.errors / s.attempts) * 100 : 0,
        avgMs: s.samples > 0 ? s.totalMs / s.samples : null,
      },
    ]),
  ) as Record<Finger, FingerStat>;
}

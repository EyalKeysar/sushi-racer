import { describe, expect, it } from 'vitest';
import {
  PLATE_RIMS,
  PRIVATE_MAX_RACERS,
  ROOM_CODE_ALPHABET,
  SUSHI_KINDS,
  SUSHI_NAMES,
} from './constants';

describe('constants', () => {
  it('has 8 sushi kinds, each with a display name', () => {
    expect(SUSHI_KINDS).toHaveLength(8);
    for (const kind of SUSHI_KINDS) expect(SUSHI_NAMES[kind]).toBeTruthy();
  });

  it('room code alphabet has no ambiguous characters', () => {
    for (const ch of ['I', 'L', 'O', '0', '1']) expect(ROOM_CODE_ALPHABET).not.toContain(ch);
  });

  it('has a plate rim colour per private racer slot', () => {
    expect(PLATE_RIMS).toHaveLength(PRIVATE_MAX_RACERS);
  });
});

import { describe, expect, it } from 'vitest';
import {
  isSushiKind,
  isValidPassword,
  isValidRoomCode,
  isValidUsername,
  normalizeRoomCode,
} from './validation';

describe('validation', () => {
  it.each([
    ['sakura_kid', true],
    ['ab', false],
    ['a'.repeat(21), false],
    ['bad name', false],
    ['Admin', false],
    ['GuestMaster', false],
    ['Sushi_Fan', true],
  ])('isValidUsername(%j) = %s', (name, ok) => {
    expect(isValidUsername(name)).toBe(ok);
  });

  it('isValidPassword', () => {
    expect(isValidPassword('1234567')).toBe(false);
    expect(isValidPassword('12345678')).toBe(true);
    expect(isValidPassword('x'.repeat(73))).toBe(false);
  });

  it('normalizes room codes', () => {
    expect(normalizeRoomCode('abc-234')).toBe('ABC234');
    expect(normalizeRoomCode('a1b0cIlO23456789')).toBe('ABC234');
    expect(isValidRoomCode('ABC234')).toBe(true);
    expect(isValidRoomCode('ABC23')).toBe(false);
    expect(isValidRoomCode('ABC231')).toBe(false);
  });

  it('isSushiKind', () => {
    expect(isSushiKind('tamago')).toBe(true);
    expect(isSushiKind('pizza')).toBe(false);
  });
});

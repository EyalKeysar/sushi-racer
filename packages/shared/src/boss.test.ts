import { describe, expect, it } from 'vitest';
import {
  blockAttack,
  BOSS_HEARTS,
  bossKind,
  bossWords,
  bossWarning,
  createBoss,
  hitBoss,
  shieldMs,
  tickBoss,
  type BossState,
} from './boss';
import { WORDS } from './words';

const boss = (over: Partial<Parameters<typeof createBoss>[0]> = {}) =>
  createBoss({ seed: 7, rating: 40, items: ['q'], ...over });

describe('createBoss', () => {
  it('sizes the boss to the rating and names it after the first weak key', () => {
    const s = boss();
    expect(s).toMatchObject({ maxHp: 300, hp: 300, hearts: BOSS_HEARTS, phase: 1, rating: 40 });
    expect(s.name).toMatch(/^The Q (Kraken|Oni|Tanuki|Dragon)$/);
    expect(s.name.endsWith(bossKind(s.name))).toBe(true);
    expect(boss({ items: [] }).name).toMatch(/^The Hungry /);
    expect(boss({ items: [' '] }).name).toMatch(/^The SPACE /);
  });

  it('clamps the rating and applies the multipliers', () => {
    expect(boss({ rating: 3 }).maxHp).toBe(Math.round(15 * 7.5));
    expect(boss({ rating: 900 }).maxHp).toBe(150 * 7.5);
    expect(boss({ hpMult: 2 }).maxHp).toBe(600);
    expect(boss({ shieldMult: 0.5 }).shieldMult).toBe(0.5);
    // 8 letters at 40 WPM: 300 ms each × 2.5
    expect(shieldMs('abcdefgh', 40)).toBe(6000);
    expect(shieldMs('abcdefgh', 40, 0.5)).toBe(3000);
    expect(shieldMs('abcde', 150)).toBe(3000);
  });
});

describe('fighting', () => {
  it('hits harder on weak keys and moves through the phases to a win', () => {
    let s = boss();
    s = hitBoss(s, 'tea');
    expect(s.hp).toBe(297);
    s = hitBoss(s, 'quiz');
    expect(s.hp).toBe(289);
    s = hitBoss({ ...s, hp: 201 }, 'tea');
    expect(s.phase).toBe(2); // 198 = 66%
    s = hitBoss({ ...s, hp: 102 }, 'tea');
    expect(s.phase).toBe(3); // 99 = 33%
    s = hitBoss({ ...s, hp: 2 }, 'tea');
    expect(s).toMatchObject({ hp: 0, status: 'WON', attack: null });
    expect(hitBoss(s, 'tea')).toBe(s);
    expect(tickBoss(s, 100_000)).toBe(s);
  });

  it('attacks on schedule and lets the shield word block it', () => {
    let s = tickBoss(boss(), 11_999);
    expect(s.attack).toBeNull();
    s = tickBoss(s, 1);
    const attack = s.attack!;
    expect(attack.word.length).toBeGreaterThanOrEqual(5);
    expect(attack.word.length).toBeLessThanOrEqual(8);
    expect(attack.word).toContain('q');
    expect(attack.endsAt).toBe(12_000 + shieldMs(attack.word, 40));
    expect(blockAttack(s, attack.id + 1)).toBe(s);
    s = blockAttack(tickBoss(s, 1000), attack.id);
    expect(s).toMatchObject({ attack: null, hearts: 3, nextAttackAt: 25_000 });
    s = tickBoss(s, 12_000);
    expect(s.attack!.id).not.toBe(attack.id);
  });

  it('warns for the two seconds before an attack, and only then', () => {
    let s = tickBoss(boss(), 9999);
    expect(bossWarning(s)).toBe(false);
    s = tickBoss(s, 1);
    expect(bossWarning(s)).toBe(true);
    s = tickBoss(s, 2000);
    expect(s.attack).not.toBeNull();
    expect(bossWarning(s)).toBe(false);
    expect(bossWarning(blockAttack(s, s.attack!.id))).toBe(false);
    expect(bossWarning({ ...tickBoss(boss(), 11_000), status: 'WON' })).toBe(false);
  });

  it('takes a heart for each missed attack and loses on the last one', () => {
    let s: BossState = boss();
    for (let heart = 3; heart > 0; heart--) {
      s = tickBoss(s, s.nextAttackAt - s.elapsedMs);
      expect(s.attack).not.toBeNull();
      s = tickBoss(s, s.attack!.endsAt - s.elapsedMs);
      expect(s.hearts).toBe(heart - 1);
      expect(s.attack).toBeNull();
    }
    expect(s.status).toBe('LOST');
    expect(tickBoss(s, 60_000)).toBe(s);
    expect(hitBoss(s, 'tea')).toBe(s);
  });

  it('attacks sooner in later phases', () => {
    const s = tickBoss({ ...boss(), phase: 3 }, 12_000);
    expect(blockAttack(s, s.attack!.id).nextAttackAt).toBe(20_000);
  });
});

describe('bossWords', () => {
  it('writes about half weak words, ending with a space', () => {
    const { chunk, state } = bossWords(boss({ items: ['e'] }), WORDS, 3000);
    expect(chunk.length).toBeGreaterThanOrEqual(3000);
    expect(chunk.endsWith(' ')).toBe(true);
    const words = chunk.trim().split(' ');
    const share = words.filter((w) => w.includes('e')).length / words.length;
    expect(share).toBeGreaterThan(0.4);
    expect(share).toBeLessThan(0.6);
    expect(state.draws).toBe(2);
    expect(bossWords(state, WORDS, 100).chunk).not.toBe(chunk.slice(0, 100));
  });

  it('copes with no weak keys, and with keys no word contains', () => {
    expect(bossWords(boss({ items: [] }), WORDS, 50).chunk.length).toBeGreaterThanOrEqual(50);
    expect(bossWords(boss({ items: ['7'] }), WORDS, 50).chunk.length).toBeGreaterThanOrEqual(50);
    expect(tickBoss(boss({ items: ['7'] }), 12_000).attack).not.toBeNull();
  });

  it('is the same for the same seed and moves', () => {
    const play = () => {
      const a = bossWords(boss(), WORDS, 100);
      const s = tickBoss(hitBoss(a.state, 'tea'), 12_000);
      return [a.chunk, s];
    };
    expect(play()).toEqual(play());
  });
});

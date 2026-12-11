import { randomBytes, scryptSync } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { isCommonPassword } from './commonPasswords';
import { hashPassword, needsRehash, verifyPassword } from './password';

describe('passwords', () => {
  it('hashes with scrypt in the documented format and a fresh salt', async () => {
    const a = await hashPassword('correct horse');
    const b = await hashPassword('correct horse');
    expect(a).toMatch(/^scrypt\$32768\$8\$1\$[A-Za-z0-9+/=]+\$[A-Za-z0-9+/=]+$/);
    expect(a).not.toBe(b);
    expect(Buffer.from(a.split('$')[5]!, 'base64')).toHaveLength(64);
    expect(needsRehash(a)).toBe(false);
  });

  it('verifies only the right password', async () => {
    const stored = await hashPassword('correct horse');
    expect(await verifyPassword('correct horse', stored)).toBe(true);
    expect(await verifyPassword('wrong horse', stored)).toBe(false);
    expect(await verifyPassword('correct horse', 'garbage')).toBe(false);
  });

  it('still verifies hashes made with the old, cheaper settings, and flags them', async () => {
    const salt = randomBytes(16);
    const hash = scryptSync('correct horse', salt, 64, { N: 16384, r: 8, p: 1 });
    const old = ['scrypt', 16384, 8, 1, salt.toString('base64'), hash.toString('base64')].join('$');
    expect(await verifyPassword('correct horse', old)).toBe(true);
    expect(needsRehash(old)).toBe(true);
  });

  it('knows the most common passwords, in any case', () => {
    expect(isCommonPassword('Password123')).toBe(true);
    expect(isCommonPassword('12345678')).toBe(true);
    expect(isCommonPassword('wasabi-on-the-belt')).toBe(false);
  });
});

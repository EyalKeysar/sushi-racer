import { describe, expect, it } from 'vitest';
import { createSession } from '../auth/sessions';
import { verifyPassword } from '../auth/password';
import { prisma } from '../db';
import { createUser } from '../../test/fixtures';
import { promoteAdmin } from './promote';
import { resetPassword } from './reset';

/** R36 – the two command-line tools that get a locked-out install back. */
describe('resetPassword', () => {
  it('sets the new password and signs the account out everywhere', async () => {
    const user = await createUser('reset');
    await createSession(prisma, user.id);
    await createSession(prisma, user.id);

    // any capitalisation of the name finds the account
    const result = await resetPassword(prisma, user.username.toUpperCase(), 'brand-new-pass');
    expect(result).toEqual({ ok: true, username: user.username });
    const after = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(await verifyPassword('brand-new-pass', after.passwordHash)).toBe(true);
    expect(await prisma.session.count({ where: { userId: user.id } })).toBe(0);
  });

  it('refuses a password the sign-up form would refuse, changing nothing', async () => {
    const user = await createUser('reset');
    const result = await resetPassword(prisma, user.username, 'short');
    expect(result.ok).toBe(false);
    const after = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(after.passwordHash).toBe('unused');
  });

  it('says so when there is no such account', async () => {
    expect(await resetPassword(prisma, 'nobody_here_x', 'brand-new-pass')).toEqual({
      ok: false,
      error: 'No user named nobody_here_x',
    });
  });
});

describe('promoteAdmin', () => {
  it('makes an account an admin', async () => {
    const user = await createUser('promo');
    expect(await promoteAdmin(prisma, user.username.toUpperCase())).toBe(user.username);
    const after = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(after.role).toBe('admin');
  });

  it('returns null for an unknown account', async () => {
    expect(await promoteAdmin(prisma, 'nobody_here_y')).toBeNull();
  });
});

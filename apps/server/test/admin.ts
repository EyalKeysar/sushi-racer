import cookieParser from 'cookie-parser';
import express from 'express';
import { createSession } from '../src/auth/sessions';
import { prisma } from '../src/db';
import type { Deps } from '../src/deps';
import { identityMiddleware } from '../src/http/identityMiddleware';
import { promoteAdmin } from '../src/scripts/promote';
import { createUser } from './fixtures';

/** A new account and the cookie that signs it in. */
export async function signedIn(prefix = 'acc') {
  const user = await createUser(prefix);
  const token = await createSession(prisma, user.id);
  return { user, cookie: `sr_session=${token}` };
}

/** A new admin account, signed in. */
export async function signedInAdmin() {
  const account = await signedIn('adm');
  await promoteAdmin(prisma, account.user.username);
  return account;
}

/** The cookie and identity middleware, for testing a middleware on its own app. */
export function cookieParserFor(deps: Deps) {
  const r = express.Router();
  r.use(cookieParser(), identityMiddleware(deps));
  return r;
}

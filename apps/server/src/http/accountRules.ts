import { z } from 'zod';
import { isValidUsername, PASSWORD_MAX, PASSWORD_MIN, USERNAME_RE } from '@sushi/shared';
import { isCommonPassword } from '../auth/commonPasswords';
import { HttpError } from './errors';

/** The rules for names and passwords, shared by sign-up and the admin routes. */

const USERNAME_MESSAGE = 'Username must be 3–20 letters, numbers or _';
const TOO_SHORT = `Password must be at least ${PASSWORD_MIN} characters`;

export const usernameSchema = z
  .string({ required_error: USERNAME_MESSAGE })
  .regex(USERNAME_RE, USERNAME_MESSAGE)
  .refine((u) => !USERNAME_RE.test(u) || isValidUsername(u), "That username isn't available");

export const passwordSchema = z
  .string({ required_error: TOO_SHORT })
  .min(PASSWORD_MIN, TOO_SHORT)
  .max(PASSWORD_MAX, `Password must be at most ${PASSWORD_MAX} characters`)
  .refine((p) => !isCommonPassword(p), 'That password is too common. Pick another one.');

export const usernameTaken = () =>
  new HttpError(409, 'USERNAME_TAKEN', 'Username taken', { username: 'Username taken' });

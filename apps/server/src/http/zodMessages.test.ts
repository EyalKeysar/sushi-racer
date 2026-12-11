import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { passwordSchema, usernameSchema } from './accountRules';
import { zodToHttpError } from './errors';

/** the first message zod gives for `input`, as a player would see it */
function messageFor(schema: z.ZodType, input: unknown): string {
  const result = schema.safeParse(input);
  if (result.success) throw new Error('expected a failure');
  return zodToHttpError(result.error).message;
}

describe('zod messages keep their zod 3 wording', () => {
  it.each([
    ['missing field', z.object({ a: z.string() }), {}, 'Required'],
    ['wrong type', z.string(), 5, 'Expected string, received number'],
    ['null', z.number(), null, 'Expected number, received null'],
    ['array', z.object({}), [], 'Expected object, received array'],
    ['float for int', z.number().int(), 1.5, 'Expected integer, received float'],
    ['short string', z.string().min(1), '', 'String must contain at least 1 character(s)'],
    ['long string', z.string().max(3), 'abcd', 'String must contain at most 3 character(s)'],
    ['small number', z.number().min(0), -1, 'Number must be greater than or equal to 0'],
    ['big number', z.number().max(10), 11, 'Number must be less than or equal to 10'],
    ['short array', z.array(z.string()).min(1), [], 'Array must contain at least 1 element(s)'],
    [
      'long array',
      z.array(z.string()).max(1),
      ['a', 'b'],
      'Array must contain at most 1 element(s)',
    ],
    [
      'enum',
      z.enum(['best', 'avg']),
      'worst',
      "Invalid enum value. Expected 'best' | 'avg', received 'worst'",
    ],
    ['extra key', z.object({}).strict(), { x: 1 }, "Unrecognized key(s) in object: 'x'"],
    ['regex', z.string().regex(/^a$/), 'b', 'Invalid'],
    ['refine', z.string().refine(() => false), 'x', 'Invalid input'],
    ['query not a number', z.coerce.number().int(), 'abc', 'Expected number, received nan'],
    ['wrong boolean', z.boolean(), 'yes', 'Expected boolean, received string'],
  ])('%s', (_name, schema, input, message) => {
    expect(messageFor(schema, input)).toBe(message);
  });

  it('a schema’s own messages still win', () => {
    expect(messageFor(z.object({ username: usernameSchema }), {})).toBe(
      'Username must be 3–20 letters, numbers or _',
    );
    expect(messageFor(usernameSchema, 42)).toBe('Expected string, received number');
    expect(messageFor(z.object({ password: passwordSchema }), {})).toBe(
      'Password must be at least 8 characters',
    );
    expect(messageFor(passwordSchema, 'short')).toBe('Password must be at least 8 characters');
  });

  it('reports the field each message belongs to', () => {
    const result = z.object({ a: z.object({ b: z.number() }) }).safeParse({ a: { b: 'x' } });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(zodToHttpError(result.error).fields).toEqual({
        'a.b': 'Expected number, received string',
      });
    }
  });
});

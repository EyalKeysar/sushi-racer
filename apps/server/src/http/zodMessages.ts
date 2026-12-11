import { z } from 'zod';

/**
 * Zod 4 words its built-in messages differently from zod 3 ("Invalid input: expected string,
 * received undefined" instead of "Required"). Those messages reach players and admins through
 * `zodToHttpError`, so this keeps the zod 3 wording. Messages a schema sets itself always win.
 */

/** zod 3's name for the type of a value */
function typeName(value: unknown): string {
  if (value === undefined) return 'undefined';
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  if (value instanceof Date) return 'date';
  if (typeof value === 'number') return Number.isNaN(value) ? 'nan' : 'number';
  return typeof value;
}

const quoted = (values: readonly unknown[], sep: string) =>
  values.map((v) => (typeof v === 'string' ? `'${v}'` : String(v))).join(sep);

type Issue = z.core.$ZodRawIssue;

/** the zod 3 message for an issue, or undefined to keep zod's own */
export function zod3Message(issue: Issue): string | undefined {
  switch (issue.code) {
    case 'invalid_type': {
      if (issue.input === undefined) return 'Required';
      if (issue.expected === 'int') {
        return typeof issue.input === 'number' && !Number.isNaN(issue.input)
          ? 'Expected integer, received float'
          : `Expected integer, received ${typeName(issue.input)}`;
      }
      return `Expected ${issue.expected}, received ${typeName(issue.input)}`;
    }
    case 'too_small': {
      const { exact, inclusive, minimum: min, origin } = issue;
      if (origin === 'string') {
        return `String must contain ${exact ? 'exactly' : inclusive ? 'at least' : 'over'} ${min} character(s)`;
      }
      if (origin === 'array' || origin === 'set') {
        return `Array must contain ${exact ? 'exactly' : inclusive ? 'at least' : 'more than'} ${min} element(s)`;
      }
      if (origin === 'number' || origin === 'int' || origin === 'bigint') {
        return `Number must be ${exact ? 'exactly equal to ' : inclusive ? 'greater than or equal to ' : 'greater than '}${min}`;
      }
      return undefined;
    }
    case 'too_big': {
      const { exact, inclusive, maximum: max, origin } = issue;
      if (origin === 'string') {
        return `String must contain ${exact ? 'exactly' : inclusive ? 'at most' : 'under'} ${max} character(s)`;
      }
      if (origin === 'array' || origin === 'set') {
        return `Array must contain ${exact ? 'exactly' : inclusive ? 'at most' : 'less than'} ${max} element(s)`;
      }
      if (origin === 'number' || origin === 'int' || origin === 'bigint') {
        return `Number must be ${exact ? 'exactly' : inclusive ? 'less than or equal to' : 'less than'} ${max}`;
      }
      return undefined;
    }
    case 'invalid_value':
      return `Invalid enum value. Expected ${quoted(issue.values, ' | ')}, received ${
        typeof issue.input === 'string' ? `'${issue.input}'` : String(issue.input)
      }`;
    case 'unrecognized_keys':
      return `Unrecognized key(s) in object: ${quoted(issue.keys, ', ')}`;
    case 'invalid_format':
      return issue.format === 'regex' ? 'Invalid' : `Invalid ${issue.format}`;
    case 'not_multiple_of':
      return `Number must be a multiple of ${issue.divisor}`;
    case 'invalid_union':
    case 'custom':
      return 'Invalid input';
    default:
      return undefined;
  }
}

z.config({ customError: zod3Message });

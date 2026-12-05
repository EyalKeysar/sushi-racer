import { didYouMean, resolve } from './match';
import type { Args, ArgSpec, ArgValue, Command, CommandContext } from './types';

export interface Token {
  text: string;
  start: number;
  end: number;
  /** written in double quotes: never an option, even if it starts with -- */
  quoted: boolean;
  /** a quote that was never closed: the line is still being typed */
  open?: boolean;
}

/** Words split on spaces; "double quotes" keep spaces. */
export function tokenize(line: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < line.length) {
    if (line[i] === ' ') {
      i++;
      continue;
    }
    const start = i;
    if (line[i] === '"') {
      const close = line.indexOf('"', i + 1);
      const end = close < 0 ? line.length : close + 1;
      const text = line.slice(i + 1, close < 0 ? line.length : close);
      tokens.push({ text, start, end, quoted: true, ...(close < 0 && { open: true }) });
      i = end;
      continue;
    }
    while (i < line.length && line[i] !== ' ') i++;
    tokens.push({ text: line.slice(start, i), start, end: i, quoted: false });
  }
  return tokens;
}

export const isOption = (t: Token) => !t.quoted && t.text.startsWith('--');

/** `play <mode> [--sudden] [--fog <level>]` */
export function usage(command: Command): string {
  const parts = [command.words[0]];
  for (const spec of command.args ?? []) {
    if (spec.flag) {
      parts.push(spec.kind === 'switch' ? `[--${spec.name}]` : `[--${spec.name} <${spec.name}>]`);
    } else {
      const name = spec.rest ? `${spec.name}…` : spec.name;
      parts.push(spec.optional ? `[${name}]` : `<${name}>`);
    }
  }
  return parts.join(' ');
}

export type Parsed =
  { ok: true; command: Command; args: Args } | { ok: false; error: string; command?: Command };

function fail(error: string, command?: Command): Parsed {
  return command
    ? { ok: false, command, error: `${error} Usage: ${usage(command)}` }
    : { ok: false, error };
}

function value(spec: ArgSpec, text: string, ctx: CommandContext): ArgValue | string[] {
  if (spec.kind === 'number') {
    const n = Number(text);
    return text !== '' && Number.isFinite(n) ? n : [`"${text}" is not a number.`];
  }
  if (spec.kind !== 'choice') return text;
  const choices = spec.choices?.(ctx) ?? [];
  const chosen = resolve(text, choices, (c) => [c.value]);
  if (chosen) return chosen.value;
  const list = choices.map((c) => c.value);
  const near = didYouMean(text, list);
  return [
    near
      ? `"${text}" is not a ${spec.name}. Did you mean "${near}"?`
      : `"${text}" is not a ${spec.name}. Choose from: ${list.join(', ')}.`,
  ];
}

/** Finds the command a line means and reads its arguments. */
export function parseLine(line: string, commands: readonly Command[], ctx: CommandContext): Parsed {
  const tokens = tokenize(line);
  const first = tokens[0];
  if (!first) return fail('Type a command, or help to see what works here.');
  const command = resolve(first.text, commands, (c) => c.words);
  if (!command) {
    const near = didYouMean(
      first.text,
      commands.flatMap((c) => c.words),
    );
    return fail(
      near
        ? `Unknown command "${first.text}". Did you mean "${near}"?`
        : `Unknown command "${first.text}". Type help to see what works here.`,
    );
  }

  const specs = command.args ?? [];
  const positional = specs.filter((s) => !s.flag);
  const options = specs.filter((s) => s.flag);
  const args: Args = {};
  let next = 0;
  const rest = tokens.slice(1);
  for (let i = 0; i < rest.length; i++) {
    const token = rest[i]!;
    if (isOption(token)) {
      const name = token.text.slice(2);
      const spec = resolve(name, options, (s) => [s.name]);
      if (!spec) return fail(`Unknown option --${name}.`, command);
      if (spec.kind === 'switch') {
        args[spec.name] = true;
        continue;
      }
      const given = rest[i + 1];
      if (!given || isOption(given)) return fail(`--${spec.name} needs a value.`, command);
      i++;
      const read = value(spec, given.text, ctx);
      if (Array.isArray(read)) return fail(read[0]!, command);
      args[spec.name] = read;
      continue;
    }
    const spec = positional[next++];
    if (!spec) return fail(`Too many words.`, command);
    if (spec.rest) {
      const words = rest.slice(i).filter((t) => !isOption(t));
      args[spec.name] = words.map((t) => t.text).join(' ');
      // options after the text still count
      const after = rest.slice(i).filter(isOption);
      if (after.length) return fail(`Put options before the ${spec.name}.`, command);
      break;
    }
    const read = value(spec, token.text, ctx);
    if (Array.isArray(read)) return fail(read[0]!, command);
    args[spec.name] = read;
  }
  const missing = positional.find((s) => !s.optional && args[s.name] === undefined);
  if (missing) return fail(`Missing ${missing.name}.`, command);
  return { ok: true, command, args };
}

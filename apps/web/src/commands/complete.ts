import { matchScore, resolve } from './match';
import { isOption, tokenize, type Token } from './parse';
import type { ArgSpec, Command, CommandContext, Suggestion } from './types';

const quote = (value: string) => (value.includes(' ') ? `"${value}"` : value);

/** A bonus for recently used commands: most recent first, gone after ten. */
function recency(id: string, recent: readonly string[]): number {
  const at = recent.indexOf(id);
  return at < 0 ? 0 : Math.max(0, 300 - at * 30);
}

interface Candidate {
  value: string;
  summary?: string;
  score: number;
}

function ranked(typed: string, items: { value: string; summary?: string; bonus?: number }[]) {
  const out: Candidate[] = [];
  for (const item of items) {
    const score = matchScore(typed, item.value);
    if (score !== null) out.push({ ...item, score: score + (item.bonus ?? 0) });
  }
  // a stable sort: equal scores (an empty word) keep the order the choices were given in
  return out.sort((a, b) => b.score - a.score);
}

const optionItems = (options: ArgSpec[]) =>
  options.map((s) => ({ value: `--${s.name}`, summary: s.summary }));

/**
 * The ways to finish the word being typed at the end of `line`, best first. Each suggestion is
 * the whole line it would produce, ending with a space ready for the next word.
 */
export function complete(
  line: string,
  commands: readonly Command[],
  ctx: CommandContext,
  recent: readonly string[] = [],
): Suggestion[] {
  const tokens = tokenize(line);
  const last = tokens.at(-1);
  const startsNew = !last || (line.endsWith(' ') && !last.open);
  const current: Token = startsNew
    ? { text: '', start: line.length, end: line.length, quoted: false }
    : last;
  const before = startsNew ? tokens : tokens.slice(0, -1);
  const prefix = line.slice(0, current.start);
  const out = (items: Candidate[]): Suggestion[] =>
    items.map((c) => ({ line: `${prefix}${quote(c.value)} `, label: c.value, summary: c.summary }));

  if (before.length === 0) {
    const items = commands.map((c) => {
      const best = Math.max(...c.words.map((w) => matchScore(current.text, w) ?? -1));
      return { c, score: best < 0 ? null : best + recency(c.id, recent) };
    });
    return items
      .filter((i): i is { c: Command; score: number } => i.score !== null)
      .sort((a, b) => b.score - a.score || a.c.words[0]!.localeCompare(b.c.words[0]!))
      .map(({ c }) => ({
        line: `${prefix}${c.words[0]} `,
        label: c.words[0]!,
        summary: c.summary,
      }));
  }

  const command = resolve(before[0]!.text, commands, (c) => c.words);
  if (!command) return [];
  const specs = command.args ?? [];
  const positional = specs.filter((s) => !s.flag);
  const options = specs.filter((s) => s.flag);

  // what the earlier words already used
  const used = new Set<string>();
  let count = 0;
  let awaiting: ArgSpec | null = null;
  for (const token of before.slice(1)) {
    if (awaiting) {
      awaiting = null;
      continue;
    }
    if (isOption(token)) {
      const spec = resolve(token.text.slice(2), options, (s) => [s.name]);
      if (!spec) continue;
      used.add(spec.name);
      if (spec.kind !== 'switch') awaiting = spec;
    } else if (!positional[count]?.rest) count++;
  }
  const choices = (spec: ArgSpec) =>
    (spec.kind === 'choice' && spec.choices?.(ctx)) || ([] as const);

  if (awaiting) return out(ranked(current.text, [...choices(awaiting)]));
  const freeOptions = options.filter((s) => !used.has(s.name));
  if (current.text.startsWith('-')) return out(ranked(current.text, optionItems(freeOptions)));
  const spec = positional[count];
  const values = spec ? ranked(current.text, [...choices(spec)]) : [];
  const more = current.text === '' ? ranked('', optionItems(freeOptions)) : [];
  return out([...values, ...more]);
}

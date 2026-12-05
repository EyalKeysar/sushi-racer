import { parseLine } from './parse';
import type { Args, Command, CommandContext } from './types';

/** What running a line led to: a result, or a question to answer first. */
export type Outcome =
  | { kind: 'done'; command?: Command; message?: string; error?: string; stay?: boolean }
  | { kind: 'confirm'; command: Command; question: string; go: () => Promise<Outcome> };

/** true, or why the command does not work here ("" when it should stay hidden) */
function availability(command: Command, ctx: CommandContext): true | string {
  const answer = command.available ? command.available(ctx) : true;
  return answer === true ? true : answer === false ? '' : answer;
}

/**
 * Global commands and the open pages' commands as one list, oldest list first. On a clash of
 * names the newest list wins, so a page can give a word its own meaning.
 */
export function mergeCommands(lists: readonly (readonly Command[])[]): Command[] {
  const taken = new Set<string>();
  const out: Command[] = [];
  for (const list of [...lists].reverse()) {
    for (const command of list) {
      if (command.words.some((w) => taken.has(w))) continue;
      for (const w of command.words) taken.add(w);
      out.push(command);
    }
  }
  return out;
}

/** The commands that work here, for suggestions and `help`. */
export function usableCommands(commands: readonly Command[], ctx: CommandContext): Command[] {
  return commands.filter((c) => availability(c, ctx) === true);
}

async function execute(command: Command, args: Args, ctx: CommandContext): Promise<Outcome> {
  try {
    const result = await command.run(args, ctx);
    return { kind: 'done', command, ...(result ?? {}) };
  } catch (e) {
    const error = e instanceof Error && e.message ? e.message : 'Something went wrong.';
    return { kind: 'done', command, error };
  }
}

/** Parses a line and runs it, or returns the question it needs answered first. */
export async function runLine(
  line: string,
  commands: readonly Command[],
  ctx: CommandContext,
): Promise<Outcome> {
  // parse against every command, so one that does not work here says why
  const parsed = parseLine(line, commands, ctx);
  if (!parsed.ok) return { kind: 'done', command: parsed.command, error: parsed.error };
  const { command, args } = parsed;
  const available = availability(command, ctx);
  if (available !== true) {
    return {
      kind: 'done',
      command,
      error: available || `${command.words[0]} does not work on this page.`,
    };
  }
  const question = command.confirm?.(args, ctx) ?? null;
  if (question)
    return { kind: 'confirm', command, question, go: () => execute(command, args, ctx) };
  return execute(command, args, ctx);
}

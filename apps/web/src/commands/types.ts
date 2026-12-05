/** The command line's building blocks (docs/COMMAND_LINE_PLAN.md §2.4). */

export interface Choice {
  value: string;
  summary?: string;
}

export interface ArgSpec {
  name: string;
  /**
   * choice: one of `choices`; text: one word, or the rest of the line with `rest`;
   * number: a number; switch: a `--flag` with no value (only with `flag`).
   */
  kind: 'choice' | 'text' | 'number' | 'switch';
  /** given as `--name value` (or `--name` for a switch) rather than by position */
  flag?: boolean;
  optional?: boolean;
  /** text only: takes every remaining word */
  rest?: boolean;
  choices?: (ctx: CommandContext) => readonly Choice[];
  summary?: string;
}

export type ArgValue = string | number | boolean;
export type Args = Record<string, ArgValue | undefined>;

export type CommandGroup = 'go' | 'play' | 'look' | 'account' | 'page' | 'admin' | 'help';

/** What a command may use. Filled in by the provider (K03). */
export interface CommandContext {
  path: string;
  navigate: (to: string) => void;
  signedIn: boolean;
  admin: boolean;
}

/**
 * A command that succeeds closes the command line (its message becomes a toast), unless it asks
 * to `stay` open, as `help` does. An error always stays.
 */
export type CommandResult = { message?: string; error?: string; stay?: boolean } | void;

export interface Command {
  id: string;
  /** the name, then its aliases */
  words: readonly string[];
  summary: string;
  args?: readonly ArgSpec[];
  group: CommandGroup;
  /** false hides the command; a string hides it and is the reason given if it is typed anyway */
  available?: (ctx: CommandContext) => boolean | string;
  /** a question that needs `y` before the command runs, or null to run at once */
  confirm?: (args: Args, ctx: CommandContext) => string | null;
  run: (args: Args, ctx: CommandContext) => CommandResult | Promise<CommandResult>;
}

/** One way to finish the line: what it becomes, and what to show. */
export interface Suggestion {
  line: string;
  label: string;
  summary?: string;
}

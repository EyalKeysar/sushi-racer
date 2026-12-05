import { createContext, useCallback, useContext, useMemo, useRef, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { useIdentity } from '../context/IdentityContext';
import { complete } from './complete';
import { mergeCommands, runLine, usableCommands, type Outcome } from './registry';
import type { Command, CommandContext, Suggestion } from './types';

interface CommandsApi {
  /** the commands that work here, newest page first */
  commands: () => Command[];
  complete: (line: string) => Suggestion[];
  run: (line: string) => Promise<Outcome>;
  /** remember a command that ran, for ranking */
  used: (command: Command) => void;
  /** adds a page's commands; the getter is read each time, so they are never stale */
  register: (get: () => readonly Command[]) => () => void;
}

const CommandsContext = createContext<CommandsApi | null>(null);
/** for `useCommands`, which works without a provider */
export const CommandsContextForHooks = CommandsContext;

const RECENT_MAX = 10;

/** The command line's list: the global commands, then whatever the open page adds. */
export function CommandsProvider({
  global = [],
  children,
}: {
  global?: readonly Command[];
  children: ReactNode;
}) {
  const navigate = useNavigate();
  const path = useLocation().pathname;
  const { identity, isAdmin } = useIdentity();
  const pages = useRef<Array<() => readonly Command[]>>([]);
  const recent = useRef<string[]>([]);

  const ctx: CommandContext = useMemo(
    () => ({
      path,
      navigate: (to: string) => void navigate(to),
      signedIn: identity?.kind === 'user',
      admin: isAdmin,
    }),
    [path, navigate, identity?.kind, isAdmin],
  );
  const ctxRef = useRef(ctx);
  ctxRef.current = ctx;
  const globalRef = useRef(global);
  globalRef.current = global;

  const all = useCallback(
    () => mergeCommands([globalRef.current, ...pages.current.map((get) => get())]),
    [],
  );

  const api = useMemo<CommandsApi>(
    () => ({
      commands: () => usableCommands(all(), ctxRef.current),
      complete: (line) =>
        complete(line, usableCommands(all(), ctxRef.current), ctxRef.current, recent.current),
      run: (line) => runLine(line, all(), ctxRef.current),
      used: (command) => {
        recent.current = [command.id, ...recent.current.filter((id) => id !== command.id)].slice(
          0,
          RECENT_MAX,
        );
      },
      register: (get) => {
        pages.current = [...pages.current, get];
        return () => {
          pages.current = pages.current.filter((g) => g !== get);
        };
      },
    }),
    [all],
  );

  return <CommandsContext.Provider value={api}>{children}</CommandsContext.Provider>;
}

export function useCommandsApi(): CommandsApi {
  const api = useContext(CommandsContext);
  if (!api) throw new Error('useCommandsApi must be used inside CommandsProvider');
  return api;
}

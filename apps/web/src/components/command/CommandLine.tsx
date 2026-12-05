import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { builtinCommands } from '../../commands/builtins';
import {
  closeCommandLine,
  takeFocusAfterCommandLine,
  useCommandLineNoteText,
  useCommandLineOpen,
} from '../../commands/commandLineStore';
import { useCommandsApi } from '../../commands/CommandsContext';
import { addToHistory, loadHistory } from '../../commands/history';
import type { Outcome } from '../../commands/registry';
import type { Suggestion } from '../../commands/types';
import { useCommands } from '../../commands/useCommands';
import { useCommandLineShortcut } from '../../commands/useCommandLineShortcut';
import { takeKeys } from '../../lib/keyboard';
import { useToast } from '../ui/Toast';
import { Results, type ResultItem } from './Results';
import { optionId, Suggestions } from './Suggestions';

const RESULTS_MAX = 5;
type Pending = Extract<Outcome, { kind: 'confirm' }>;

/** The command line: a centred panel over the page (docs/COMMAND_LINE_PLAN.md §2.5). */
export function CommandLine() {
  useCommandLineShortcut();
  const open = useCommandLineOpen();
  const note = useCommandLineNoteText();
  const api = useCommandsApi();
  const toast = useToast();
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const listId = useId();
  const noteId = useId();
  const [line, setLine] = useState('');
  const [selected, setSelected] = useState(-1);
  const [browsing, setBrowsing] = useState(-1);
  const [history, setHistory] = useState(loadHistory);
  const [results, setResults] = useState<ResultItem[]>([]);
  const [pending, setPending] = useState<Pending | null>(null);
  const [said, setSaid] = useState('');
  const nextId = useRef(1);

  useCommands(
    builtinCommands({
      commands: () => api.commands(),
      history: () => history,
      clear: () => setResults([]),
    }),
  );

  // open: show it modally and take the keys; closed: give the focus back
  useEffect(() => {
    const el = dialog.current;
    if (!open || !el) return;
    const opener = document.activeElement;
    const release = takeKeys('command line');
    if (typeof el.showModal === 'function' && !el.open) el.showModal();
    else el.setAttribute('open', '');
    setLine('');
    setSelected(-1);
    setBrowsing(-1);
    setPending(null);
    input.current?.focus();
    return () => {
      if (typeof el.close === 'function' && el.open) el.close();
      else el.removeAttribute('open');
      release();
      // a part of the page a command showed, or where the focus was before
      const shown = takeFocusAfterCommandLine();
      if (shown?.isConnected) shown.focus({ preventScroll: true });
      else if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, [open]);

  // worked out on every render: the page's commands can change while the line does not
  const suggestions = open && !pending ? api.complete(line) : [];
  const best = suggestions[selected] ?? suggestions[0];
  const ghost = line && best?.line.startsWith(line) ? best.line.slice(line.length).trimEnd() : '';

  const say = useCallback((item: Omit<ResultItem, 'id'>) => {
    const id = nextId.current++;
    setResults((r) => [...r, { ...item, id }].slice(-RESULTS_MAX));
    setSaid(item.text);
  }, []);

  const settle = useCallback(
    (ran: string, outcome: Outcome) => {
      setLine('');
      setSelected(-1);
      setBrowsing(-1);
      if (outcome.kind === 'confirm') {
        setPending(outcome);
        say({ line: ran, text: outcome.question });
        return;
      }
      setPending(null);
      if (outcome.error) {
        say({ line: ran, text: outcome.error, error: true });
        return;
      }
      if (outcome.command) api.used(outcome.command);
      if (outcome.stay) {
        if (outcome.message) say({ line: ran, text: outcome.message });
        return;
      }
      closeCommandLine();
      if (outcome.message) toast.show(outcome.message);
    },
    [api, say, toast],
  );

  async function submit(text: string) {
    if (pending) {
      const yes = /^y(es)?$/i.test(text.trim());
      if (!yes) {
        setPending(null);
        setLine('');
        say({ line: text, text: 'Cancelled.' });
        return;
      }
      settle(text, await pending.go());
      return;
    }
    if (!text.trim()) return;
    setHistory(addToHistory(text));
    settle(text, await api.run(text));
  }

  function take(s: Suggestion) {
    setLine(s.line);
    setSelected(-1);
    setBrowsing(-1);
    input.current?.focus();
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Escape') {
      e.preventDefault();
      if (pending) {
        setPending(null);
        say({ line: '', text: 'Cancelled.' });
      } else closeCommandLine();
    } else if (e.key === 'Tab' && !e.shiftKey) {
      e.preventDefault();
      if (best) take(best);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const chosen = suggestions[selected];
      void submit(chosen ? chosen.line.trimEnd() : line);
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      const up = e.key === 'ArrowUp';
      const inHistory = line === '' || (browsing >= 0 && line === history[browsing]);
      if (inHistory && (up || browsing >= 0)) {
        const next = Math.min(history.length - 1, Math.max(-1, browsing + (up ? 1 : -1)));
        setBrowsing(next);
        setLine(next < 0 ? '' : history[next]!);
        setSelected(-1);
        return;
      }
      const n = suggestions.length;
      if (!n) return;
      setSelected((s) => (up ? (s <= 0 ? n - 1 : s - 1) : (s + 1) % n));
    }
  }

  return (
    <dialog
      ref={dialog}
      aria-label="Command line"
      onCancel={(e) => {
        e.preventDefault();
        closeCommandLine();
      }}
      onClick={(e) => e.target === dialog.current && closeCommandLine()}
      className="mx-auto mt-[18vh] w-[min(92vw,640px)] overflow-hidden rounded-xl border border-border bg-surface p-0 text-text shadow-raised backdrop:bg-black/40"
    >
      {open && (
        <>
          <div className="relative flex items-center gap-2 px-4">
            <span aria-hidden="true" className="font-mono text-lg text-primary">
              ›
            </span>
            <div className="relative flex-1">
              <p
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 overflow-hidden py-3 font-mono text-lg whitespace-pre"
              >
                <span className="invisible">{line}</span>
                <span className="text-muted">{ghost}</span>
              </p>
              <input
                ref={input}
                role="combobox"
                aria-label={pending ? pending.question : 'Command'}
                aria-expanded={suggestions.length > 0}
                aria-controls={listId}
                aria-describedby={note ? noteId : undefined}
                aria-autocomplete="list"
                aria-activedescendant={selected >= 0 ? optionId(selected) : undefined}
                value={line}
                placeholder={pending ? 'Type y to confirm' : 'Type a command, or help'}
                autoComplete="off"
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                onChange={(e) => {
                  setLine(e.target.value);
                  setSelected(-1);
                  setBrowsing(-1);
                }}
                onKeyDown={onKeyDown}
                className="relative w-full bg-transparent py-3 font-mono text-lg outline-none placeholder:text-muted"
              />
            </div>
          </div>
          {note && (
            <p
              id={noteId}
              className="border-t border-border bg-surface-2 px-4 py-2 text-sm font-medium"
            >
              {note}
            </p>
          )}
          {suggestions.length > 0 && (
            <Suggestions id={listId} items={suggestions} selected={selected} onPick={take} />
          )}
          <Results items={results} />
          <p className="border-t border-border px-4 py-2 text-xs text-muted">
            Tab completes · Enter runs · ↑ history · Esc closes
          </p>
          <p aria-live="polite" className="sr-only">
            {said}
          </p>
        </>
      )}
    </dialog>
  );
}

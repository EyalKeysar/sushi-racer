import { useEffect, useRef, useState } from 'react';
import { keysTaken } from '../../lib/keyboard';

export interface KeyCaptureProps {
  onChar: (char: string) => void;
  onEscape: () => void;
  onBackspace: () => void;
  hint: string;
}

/**
 * The field that catches the typing in games where you type at things on screen. It keeps the
 * focus; typing anywhere on the page (but not on a control) comes back to it.
 */
export function KeyCapture({ onChar, onEscape, onBackspace, hint }: KeyCaptureProps) {
  const ref = useRef<HTMLInputElement>(null);
  const handlers = useRef({ onChar, onEscape, onBackspace });
  handlers.current = { onChar, onEscape, onBackspace };
  const [focused, setFocused] = useState(true);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.focus();
    // ARCH §9.1 – native, so mobile keyboards and composition behave
    const onBeforeInput = (e: InputEvent) => {
      e.preventDefault();
      if (e.inputType.startsWith('insert')) {
        for (const char of e.data ?? '') handlers.current.onChar(char);
      }
    };
    const onWindowKey = (e: KeyboardEvent) => {
      if (keysTaken() || e.ctrlKey || e.metaKey || e.altKey || e.key === 'Tab') return;
      if ((e.target as Element | null)?.closest?.('input, button, a, select, dialog')) return;
      el.focus();
      if (e.key === 'Escape') handlers.current.onEscape();
    };
    el.addEventListener('beforeinput', onBeforeInput);
    window.addEventListener('keydown', onWindowKey);
    return () => {
      el.removeEventListener('beforeinput', onBeforeInput);
      window.removeEventListener('keydown', onWindowKey);
    };
  }, []);

  return (
    <input
      ref={ref}
      type="text"
      value=""
      onChange={() => {}}
      aria-label="Game keyboard"
      placeholder={focused ? hint : 'Press any key to keep typing'}
      autoComplete="off"
      autoCorrect="off"
      autoCapitalize="off"
      spellCheck={false}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          onEscape();
        }
        if (e.key === 'Backspace') {
          e.preventDefault();
          onBackspace();
        }
      }}
      className="h-12 w-full rounded-md border-2 border-border bg-surface px-4 text-center text-sm outline-none focus:border-primary"
    />
  );
}

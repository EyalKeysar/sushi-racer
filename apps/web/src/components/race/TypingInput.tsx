import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import type { EngineAction, EngineState } from '@sushi/shared';

export interface TypingInputProps {
  state: EngineState;
  hasError: boolean;
  locked: boolean;
  onAction: (a: EngineAction) => void;
  placeholder?: string;
  /** code: Enter types a newline, shown as ⏎ */
  multiline?: boolean;
  onBlur?: () => void;
  onFocus?: () => void;
}

/**
 * ARCH §9.1 – the value is controlled by the engine. A native `beforeinput` listener turns every
 * insert (typing, paste, drop, autocorrect) into one engine insert per character.
 */
export const TypingInput = forwardRef<HTMLInputElement | null, TypingInputProps>(
  function TypingInput(
    { state, hasError, locked, onAction, placeholder, multiline = false, onBlur, onFocus },
    forwardedRef,
  ) {
    const ref = useRef<HTMLInputElement>(null);
    useImperativeHandle(forwardedRef, () => ref.current as HTMLInputElement);
    const actionRef = useRef(onAction);
    actionRef.current = onAction;
    const multilineRef = useRef(multiline);
    multilineRef.current = multiline;
    const [capsLock, setCapsLock] = useState(false);
    const [shaking, setShaking] = useState(false);

    useEffect(() => {
      const el = ref.current;
      if (!el) return;
      const onBeforeInput = (e: InputEvent) => {
        e.preventDefault();
        const t = e.inputType;
        if (
          t === 'insertText' ||
          t === 'insertFromPaste' ||
          t === 'insertFromDrop' ||
          t === 'insertReplacementText' ||
          t === 'insertCompositionText'
        ) {
          const data = e.data ?? e.dataTransfer?.getData('text/plain') ?? '';
          const typed = data.replace(multilineRef.current ? /\r/g : /[\r\n]/g, '');
          for (const ch of typed) actionRef.current({ type: 'insert', char: ch });
        } else if (t === 'insertLineBreak' && multilineRef.current) {
          actionRef.current({ type: 'insert', char: '\n' });
        } else if (t === 'deleteContentBackward') {
          actionRef.current({ type: 'backspace' });
        } else if (t === 'deleteWordBackward' || t === 'deleteSoftLineBackward') {
          actionRef.current({ type: 'clearWord' });
        }
      };
      el.addEventListener('beforeinput', onBeforeInput);
      return () => el.removeEventListener('beforeinput', onBeforeInput);
    }, []);

    // keep the caret at the end of the input
    useEffect(() => {
      const el = ref.current;
      if (el && document.activeElement === el)
        el.setSelectionRange(el.value.length, el.value.length);
    }, [state.input]);

    useEffect(() => {
      if (state.lastEvent === 'error-start' || state.lastEvent === 'blocked') setShaking(true);
    }, [state]);

    function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
      setCapsLock(e.getModifierState?.('CapsLock') ?? false);
      if (e.key === 'Enter' && multiline) {
        // handled here, so no `beforeinput` follows
        e.preventDefault();
        if (!locked) onAction({ type: 'insert', char: '\n' });
      }
      if (e.key === 'Backspace') {
        e.preventDefault();
        if (locked) return;
        onAction(e.ctrlKey || e.altKey ? { type: 'clearWord' } : { type: 'backspace' });
      }
    }

    function forceCaretEnd() {
      const el = ref.current;
      if (el) el.setSelectionRange(el.value.length, el.value.length);
    }

    return (
      <div>
        <input
          ref={ref}
          type="text"
          value={state.input.replace(/\n/g, '⏎')}
          onChange={() => {}}
          readOnly={locked}
          placeholder={placeholder}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          inputMode="text"
          aria-label="Type the passage here"
          aria-invalid={hasError || undefined}
          onKeyDown={onKeyDown}
          onKeyUp={forceCaretEnd}
          onSelect={forceCaretEnd}
          onClick={forceCaretEnd}
          onBlur={onBlur}
          onFocus={onFocus}
          onAnimationEnd={() => setShaking(false)}
          className={`h-14 w-full rounded-md border-2 px-4 font-mono text-[1.25rem] leading-7 outline-none ${
            hasError
              ? 'border-error bg-error-bg text-error'
              : 'border-border bg-surface text-text focus:border-primary'
          } ${shaking ? 'shake' : ''} ${locked ? 'cursor-not-allowed' : ''}`}
        />
        {capsLock && <p className="mt-1 text-sm text-muted">Caps Lock is on</p>}
      </div>
    );
  },
);

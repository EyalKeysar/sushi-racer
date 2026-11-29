import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import type { TargetAction } from '@sushi/shared';

export interface TargetInputProps {
  onAction: (a: TargetAction) => void;
  locked?: boolean;
  placeholder?: string;
}

/**
 * The input for target typing. It stays empty: a native `beforeinput` listener (ARCH §9.1) turns
 * each character into an `insert`; Backspace and Escape let go of the current word.
 */
export const TargetInput = forwardRef<HTMLInputElement | null, TargetInputProps>(
  function TargetInput({ onAction, locked = false, placeholder }, forwardedRef) {
    const ref = useRef<HTMLInputElement>(null);
    useImperativeHandle(forwardedRef, () => ref.current as HTMLInputElement);
    const latest = useRef({ onAction, locked });
    latest.current = { onAction, locked };

    useEffect(() => {
      const el = ref.current;
      if (!el) return;
      const onBeforeInput = (e: InputEvent) => {
        e.preventDefault();
        const { onAction: act, locked: off } = latest.current;
        if (off) return;
        if (e.inputType.startsWith('delete')) {
          act({ type: 'release' });
          return;
        }
        const data = e.data ?? e.dataTransfer?.getData('text/plain') ?? '';
        for (const char of data.replace(/[\r\n]/g, '')) act({ type: 'insert', char });
      };
      el.addEventListener('beforeinput', onBeforeInput);
      return () => el.removeEventListener('beforeinput', onBeforeInput);
    }, []);

    return (
      <input
        ref={ref}
        type="text"
        value=""
        onChange={() => {}}
        readOnly={locked}
        placeholder={placeholder}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
        inputMode="text"
        aria-label="Type a word"
        onKeyDown={(e) => {
          if (e.key !== 'Backspace' && e.key !== 'Escape') return;
          e.preventDefault();
          if (!locked) onAction({ type: 'release' });
        }}
        className={`h-14 w-full rounded-md border-2 border-border bg-surface px-4 font-mono text-[1.25rem] leading-7 text-text outline-none focus:border-primary ${
          locked ? 'cursor-not-allowed' : ''
        }`}
      />
    );
  },
);

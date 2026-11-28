import { useRef, type KeyboardEvent } from 'react';
import { SUSHI_KINDS, SUSHI_NAMES, type SushiKind } from '@sushi/shared';
import { Sushi } from './Sushi';

export interface SushiPickerProps {
  value: SushiKind;
  onChange: (kind: SushiKind) => void;
  label?: string;
}

/** DESIGN §4.8 – radio group of 8 sushi avatars; arrow keys move selection. */
export function SushiPicker({ value, onChange, label = 'Pick your sushi' }: SushiPickerProps) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  function onKeyDown(e: KeyboardEvent, index: number) {
    const delta =
      e.key === 'ArrowRight' || e.key === 'ArrowDown'
        ? 1
        : e.key === 'ArrowLeft' || e.key === 'ArrowUp'
          ? -1
          : 0;
    if (!delta) return;
    e.preventDefault();
    const next = (index + delta + SUSHI_KINDS.length) % SUSHI_KINDS.length;
    const kind = SUSHI_KINDS[next];
    if (!kind) return;
    onChange(kind);
    refs.current[next]?.focus();
  }

  return (
    <div role="radiogroup" aria-label={label} className="grid grid-cols-4 gap-2">
      {SUSHI_KINDS.map((kind, i) => {
        const selected = kind === value;
        return (
          <button
            key={kind}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={SUSHI_NAMES[kind]}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(kind)}
            onKeyDown={(e) => onKeyDown(e, i)}
            className={`flex h-16 items-center justify-center rounded-md bg-surface-2 ${
              selected ? 'ring-3 ring-primary' : 'hover:ring-1 hover:ring-border'
            }`}
          >
            <Sushi kind={kind} size={56} decorative />
          </button>
        );
      })}
    </div>
  );
}

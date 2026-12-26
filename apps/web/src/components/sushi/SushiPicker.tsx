import { useRef, type KeyboardEvent } from 'react';
import { SUSHI_KINDS, SUSHI_NAMES, type SushiKind } from '@sushi/shared';
import { Sushi, SUSHI_TRAITS } from './Sushi';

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
    <div className="flex flex-col gap-2">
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
              title={`${SUSHI_NAMES[kind]} — ${SUSHI_TRAITS[kind]}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => onChange(kind)}
              onKeyDown={(e) => onKeyDown(e, i)}
              className={`sushi-tile flex h-16 items-center justify-center rounded-md bg-surface-2 ${
                selected ? 'ring-3 ring-primary' : 'hover:ring-1 hover:ring-border'
              }`}
            >
              <Sushi
                kind={kind}
                size={56}
                mood={selected ? 'celebrate' : 'idle'}
                className={selected ? 'sushi-idle' : undefined}
                decorative
              />
            </button>
          );
        })}
      </div>
      <p className="text-xs text-muted">
        <span className="font-medium text-text">{SUSHI_NAMES[value]}</span> · {SUSHI_TRAITS[value]}
      </p>
    </div>
  );
}

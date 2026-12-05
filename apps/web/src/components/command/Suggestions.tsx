import { useEffect, useRef } from 'react';
import type { Suggestion } from '../../commands/types';

export const optionId = (i: number) => `command-option-${i}`;

/** The ways to finish the line; the chosen one is kept in view. */
export function Suggestions({
  id,
  items,
  selected,
  onPick,
}: {
  id: string;
  items: readonly Suggestion[];
  selected: number;
  onPick: (s: Suggestion) => void;
}) {
  const list = useRef<HTMLUListElement>(null);
  useEffect(() => {
    list.current?.querySelector(`#${optionId(selected)}`)?.scrollIntoView?.({ block: 'nearest' });
  }, [selected]);

  return (
    <ul
      ref={list}
      id={id}
      role="listbox"
      aria-label="Suggestions"
      className="max-h-72 overflow-y-auto border-t border-border py-1"
    >
      {items.map((s, i) => (
        <li
          key={s.line}
          id={optionId(i)}
          role="option"
          aria-selected={i === selected}
          // the input keeps the focus
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onPick(s)}
          className={`flex cursor-pointer items-baseline gap-4 px-4 py-1.5 ${
            i === selected ? 'bg-surface-2' : 'hover:bg-surface-2'
          }`}
        >
          <span className="font-mono">{s.line.trimEnd()}</span>
          {s.summary && <span className="ml-auto truncate text-sm text-muted">{s.summary}</span>}
        </li>
      ))}
    </ul>
  );
}

import type { ReactNode } from 'react';

export function StatTile({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs leading-4 font-medium tracking-wide text-muted uppercase">
        {label}
      </span>
      <span className="font-display text-[2.5rem] leading-[3rem] font-bold tabular-nums">
        {value}
      </span>
    </div>
  );
}

/** The boss's health. */
export function BossBar({ hp, maxHp }: { hp: number; maxHp: number }) {
  const share = maxHp > 0 ? Math.max(0, Math.min(1, hp / maxHp)) : 0;
  return (
    <div className="flex w-full items-center gap-3">
      <div
        role="progressbar"
        aria-label="Boss health"
        aria-valuemin={0}
        aria-valuemax={maxHp}
        aria-valuenow={hp}
        className="h-4 flex-1 overflow-hidden rounded-full bg-surface-2"
      >
        <div
          className="h-full rounded-full bg-error transition-[width] duration-200"
          style={{ width: `${share * 100}%` }}
        />
      </div>
      <span className="font-mono text-sm tabular-nums" aria-hidden="true">
        {hp} / {maxHp}
      </span>
    </div>
  );
}

/** Your hearts as little pieces of sushi, filled while you still have them. */
export function Hearts({ hearts, max }: { hearts: number; max: number }) {
  return (
    <p className="flex items-center gap-2 text-sm font-medium">
      <span className="flex gap-1" aria-hidden="true">
        {Array.from({ length: max }, (_, i) => (
          <span
            key={i}
            data-testid={i < hearts ? 'heart-full' : 'heart-empty'}
            className={`h-4 w-6 rounded-full border-2 border-primary ${
              i < hearts ? 'bg-primary' : ''
            }`}
          />
        ))}
      </span>
      {hearts} hearts
    </p>
  );
}

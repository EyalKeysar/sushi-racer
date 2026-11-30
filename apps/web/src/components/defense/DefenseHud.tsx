import { previewWave, type CustomerKind, type DefenseState } from '@sushi/shared';

const KIND_NAMES: Record<CustomerKind, [string, string]> = {
  NORMAL: ['cat', 'cats'],
  FAST: ['kid', 'kids'],
  BIG: ['grandma', 'grandmas'],
  VIP: ['VIP', 'VIPs'],
  BOSS: ['big boss', 'big bosses'],
};

/** "8 cats, 2 kids" */
export function describeWave(kinds: readonly CustomerKind[]): string {
  return (Object.keys(KIND_NAMES) as CustomerKind[])
    .flatMap((kind) => {
      const n = kinds.filter((k) => k === kind).length;
      return n ? [`${n} ${KIND_NAMES[kind][n === 1 ? 0 : 1]}`] : [];
    })
    .join(', ');
}

/** Hearts, coins, the wave and who comes next. */
export function DefenseHud({ game }: { game: DefenseState }) {
  const next =
    game.phase === 'BUILD' ? describeWave(previewWave(game)) : `${game.queue.length} still coming`;
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-1 font-mono text-lg tabular-nums">
      <span>
        Hearts {game.hearts}/{game.maxHearts}
      </span>
      <span>Coins {game.coins}</span>
      <span>Wave {game.wave}</span>
      <span className="font-sans text-sm text-muted">
        {game.phase === 'BUILD' ? 'Next: ' : ''}
        {next}
      </span>
    </div>
  );
}

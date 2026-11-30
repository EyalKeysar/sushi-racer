import type { Defense } from '../../hooks/useDefense';
import { Button } from '../ui/Button';
import { BuildBar } from './BuildBar';
import { DefenseHud } from './DefenseHud';
import { DefenseMap } from './DefenseMap';
import { KeyCapture } from './KeyCapture';
import type { LayoutId } from './maps';

/** The playing area: numbers, belt, keyboard field and (between waves) the build bar. */
export function DefensePlay({ defense, layout }: { defense: Defense; layout: LayoutId }) {
  const { game, paused, armed, targets } = defense;
  const building = game.phase === 'BUILD';
  return (
    <div className="flex flex-col gap-3">
      <DefenseHud game={game} />
      <div className="relative">
        <DefenseMap layout={layout} game={game} targets={targets} armed={armed} />
        {paused && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-lg bg-surface/95">
            <p role="status" className="font-display text-xl font-semibold">
              Paused
            </p>
            <Button onClick={defense.resume}>Resume (Escape)</Button>
          </div>
        )}
      </div>
      <KeyCapture
        onChar={defense.type}
        onEscape={defense.escape}
        onBackspace={defense.release}
        hint={
          building
            ? 'Type a tower name, or ready'
            : 'Type a customer’s word · Backspace lets go · Escape pauses'
        }
      />
      {building && !defense.done && <BuildBar coins={game.coins} armed={armed} targets={targets} />}
      <p aria-live="polite" className="sr-only" data-testid="defense-news">
        {defense.announcement}
      </p>
    </div>
  );
}

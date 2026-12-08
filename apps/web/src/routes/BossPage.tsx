import { action, quitCommand } from '../commands/page';
import { useCommands } from '../commands/useCommands';
import { BossPlay } from '../components/boss/BossPlay';
import { BossResult } from '../components/boss/BossResult';
import { SpectatorBanner } from '../components/layout/SpectatorBanner';
import { useBossFight } from '../hooks/useBossFight';
import { useSpectatorDevice } from '../hooks/useSpectatorDevice';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

/** /boss – a fight against your own weak keys. */
export function BossPage({ countdownMs }: { countdownMs?: number }) {
  useDocumentTitle('Weakness Boss');
  const spectator = useSpectatorDevice();
  const game = useBossFight(countdownMs);
  const { stage, boss, engine } = game;
  useCommands([
    ...(stage === 'ready' && !spectator ? [action(['start'], 'Fight the boss', game.start)] : []),
    quitCommand,
  ]);

  return (
    <div className="flex flex-col gap-6">
      {spectator && <SpectatorBanner />}
      <h1 tabIndex={-1} className="font-display text-[1.75rem] leading-9 font-semibold">
        Weakness Boss
      </h1>

      <BossPlay game={game} canStart={!spectator} />

      {boss && stage === 'over' && (
        <BossResult
          boss={boss}
          engine={engine}
          saveFailed={game.posted === 'failed'}
          onAgain={game.again}
        />
      )}
    </div>
  );
}

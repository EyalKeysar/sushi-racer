import { useEffect, useRef } from 'react';
import { chaserWpm, DEFAULT_SUSHI, type GameBoardRow } from '@sushi/shared';
import { action, quitCommand } from '../commands/page';
import { useCommands } from '../commands/useCommands';

import { useIdentity } from '../context/IdentityContext';
import { useCountdown } from '../hooks/useCountdown';
import { useEndless } from '../hooks/useEndless';
import { useSpectatorDevice } from '../hooks/useSpectatorDevice';
import { formatDuration } from '../lib/format';
import { EndlessBelt } from '../components/endless/EndlessBelt';
import { GameOver } from '../components/endless/GameOver';
import { GameBoard } from '../components/games/GameBoard';
import { SpectatorBanner } from '../components/layout/SpectatorBanner';
import { CountdownOverlay } from '../components/race/CountdownOverlay';
import { PassageText } from '../components/race/PassageText';
import { TypingInput } from '../components/race/TypingInput';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

/** "Faster!" is announced for a moment this often */
const FASTER_EVERY_MS = 20_000;
const FASTER_SHOWN_MS = 3000;

const survived = (row: GameBoardRow) => formatDuration(row.score * 1000);

/** /endless – type to stay ahead of the chef's chopsticks. */
export function EndlessPage({ countdownMs }: { countdownMs?: number }) {
  useDocumentTitle('Endless Belt');
  const spectator = useSpectatorDevice();
  const { identity } = useIdentity();
  const game = useEndless(countdownMs);
  useCommands([
    ...(game.phase === 'idle' && !spectator
      ? [action(['start'], 'Start the belt', game.start)]
      : []),
    quitCommand,
  ]);
  const { phase, chaser, engine } = game;
  const inputRef = useRef<HTMLInputElement>(null);
  const msLeft = useCountdown(phase === 'countdown' ? game.goAt : null);
  const speed = chaserWpm(chaser.elapsedMs);
  const playing = phase === 'countdown' || phase === 'running' || phase === 'paused';
  const faster =
    phase === 'running' &&
    chaser.elapsedMs >= FASTER_EVERY_MS &&
    chaser.elapsedMs % FASTER_EVERY_MS < FASTER_SHOWN_MS;

  useEffect(() => {
    if (phase === 'running') inputRef.current?.focus();
  }, [phase]);

  return (
    <div className="flex flex-col gap-6">
      {spectator && <SpectatorBanner />}
      <div className="flex flex-wrap items-center gap-4">
        <h1 tabIndex={-1} className="font-display text-[1.75rem] leading-9 font-semibold">
          Endless Belt
        </h1>
        {playing && (
          <p className="ml-auto flex gap-4 font-mono text-lg tabular-nums">
            <span>Chef speed {Math.floor(speed)} WPM</span>
            <span aria-label="Elapsed time">{formatDuration(chaser.elapsedMs)}</span>
          </p>
        )}
      </div>

      {(phase === 'idle' || phase === 'loading') && (
        <Card className="flex flex-col items-start gap-3">
          <p>
            The chef&apos;s chopsticks follow your sushi down the belt, and they keep getting
            faster. Type to stay ahead.
          </p>
          {game.best > 0 && (
            <p className="text-muted">Personal best: {formatDuration(game.best * 1000)}</p>
          )}
          {game.error && (
            <p role="alert" className="text-error">
              {game.error}
            </p>
          )}
          {!spectator && (
            <Button onClick={() => void game.start()} loading={phase === 'loading'}>
              Start
            </Button>
          )}
        </Card>
      )}

      {playing && (
        <>
          <EndlessBelt
            gap={engine.progressChars - chaser.chaser}
            wpm={speed}
            sushi={identity?.sushi ?? DEFAULT_SUSHI}
            cosmetics={identity?.cosmetics}
            moving={phase === 'running'}
            overlay={
              phase === 'countdown' ? (
                <CountdownOverlay msLeft={msLeft} />
              ) : phase === 'paused' ? (
                <p
                  role="status"
                  className="absolute inset-0 flex items-center justify-center rounded-lg bg-surface/90 font-medium"
                >
                  Paused
                </p>
              ) : null
            }
          />
          <p aria-live="polite" className="h-6 text-center font-display text-lg text-link">
            {faster ? 'Faster!' : ''}
          </p>
          <Card className="flex flex-col gap-4">
            <PassageText
              text={engine.state.text}
              committed={engine.state.committed}
              input={engine.state.input}
              locked={phase !== 'running'}
            />
            <TypingInput
              ref={inputRef}
              state={engine.state}
              hasError={engine.hasError}
              locked={phase !== 'running'}
              onAction={engine.dispatch}
              placeholder={phase === 'countdown' ? 'Get ready…' : undefined}
            />
          </Card>
        </>
      )}

      {phase === 'over' && (
        <GameOver
          elapsedMs={chaser.elapsedMs}
          engine={engine}
          best={game.best}
          saveFailed={game.posted === 'failed'}
          onRetry={() => void game.start()}
        />
      )}

      {/* a new key reloads the board once this run is saved */}
      {!playing && (
        <GameBoard key={game.posted} game="ENDLESS" scoreLabel="Time" formatScore={survived} />
      )}
    </div>
  );
}

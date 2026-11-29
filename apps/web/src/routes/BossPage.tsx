import { useEffect, useRef } from 'react';
import { BOSS_HEARTS, bossKind, shieldMs } from '@sushi/shared';
import { BossArt } from '../components/boss/BossArt';
import { BossBar, Hearts } from '../components/boss/BossBar';
import { BossResult } from '../components/boss/BossResult';
import { ShieldPrompt } from '../components/boss/ShieldPrompt';
import { SpectatorBanner } from '../components/layout/SpectatorBanner';
import { CountdownOverlay } from '../components/race/CountdownOverlay';
import { PassageText } from '../components/race/PassageText';
import { TypingInput } from '../components/race/TypingInput';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Spinner } from '../components/ui/Spinner';
import { useBossFight } from '../hooks/useBossFight';
import { useCountdown } from '../hooks/useCountdown';
import { useSpectatorDevice } from '../hooks/useSpectatorDevice';

/** /boss – a fight against your own weak keys. */
export function BossPage({ countdownMs }: { countdownMs?: number }) {
  const spectator = useSpectatorDevice();
  const game = useBossFight(countdownMs);
  const { stage, boss, engine } = game;
  const attack = stage === 'fight' ? (boss?.attack ?? null) : null;
  const locked = stage !== 'fight' || !!attack;
  const msLeft = useCountdown(stage === 'countdown' ? game.goAt : null);
  const inputRef = useRef<HTMLInputElement>(null);

  // focus returns to the main input at GO and after each attack
  useEffect(() => {
    if (!locked) inputRef.current?.focus();
  }, [locked]);

  const playing = stage === 'countdown' || stage === 'fight' || stage === 'paused';

  return (
    <div className="flex flex-col gap-6">
      {spectator && <SpectatorBanner />}
      <h1 tabIndex={-1} className="font-display text-[1.75rem] leading-9 font-semibold">
        Weakness Boss
      </h1>

      {!boss && (
        <Card className="flex items-center gap-3 text-muted">
          <Spinner /> The boss is studying your typing…
        </Card>
      )}

      {boss && stage !== 'over' && (
        <Card className="flex flex-col items-center gap-3">
          <h2 className="font-display text-xl font-semibold">{boss.name}</h2>
          <BossArt kind={bossKind(boss.name)} phase={boss.phase} name={boss.name} />
          <BossBar hp={boss.hp} maxHp={boss.maxHp} />
          <Hearts hearts={boss.hearts} max={BOSS_HEARTS} />
          {stage === 'ready' && (
            <>
              <p className="text-center text-muted">
                {boss.items.length
                  ? `Words with ${boss.items.map((i) => `“${i}”`).join(', ')} hit twice as hard.`
                  : 'Play a few games so the boss can learn your weak spots.'}
              </p>
              <p className="text-center text-muted">
                Type to wear it down. When it attacks, type the shield word in time.
              </p>
              {!spectator && <Button onClick={game.start}>Fight</Button>}
            </>
          )}
        </Card>
      )}

      <p aria-live="assertive" className="sr-only">
        {attack ? `Attack! Type ${attack.word} to block.` : ''}
      </p>

      {boss && attack && (
        <ShieldPrompt
          key={attack.id}
          word={attack.word}
          msLeft={attack.endsAt - boss.elapsedMs}
          totalMs={shieldMs(attack.word, boss.rating, boss.shieldMult)}
          onBlock={() => game.block(attack.id)}
        />
      )}

      {playing && (
        <Card className="relative flex flex-col gap-4">
          <PassageText
            text={engine.state.text}
            committed={engine.state.committed}
            input={engine.state.input}
            locked={locked}
          />
          <TypingInput
            ref={inputRef}
            state={engine.state}
            hasError={engine.hasError}
            locked={locked}
            onAction={engine.dispatch}
            placeholder={stage === 'countdown' ? 'Get ready…' : undefined}
          />
          {stage === 'countdown' && <CountdownOverlay msLeft={msLeft} />}
          {stage === 'paused' && (
            <p
              role="status"
              className="absolute inset-0 flex items-center justify-center rounded-lg bg-surface/90 font-medium"
            >
              Paused
            </p>
          )}
        </Card>
      )}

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

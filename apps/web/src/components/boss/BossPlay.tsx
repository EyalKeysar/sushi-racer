import { useEffect, useRef } from 'react';
import { BOSS_HEARTS, bossKind, bossWarning, shieldMs } from '@sushi/shared';
import type { useBossFight } from '../../hooks/useBossFight';
import { useCountdown } from '../../hooks/useCountdown';
import { useIgnoreHabitSpace } from '../../hooks/useIgnoreHabitSpace';
import { CountdownOverlay } from '../race/CountdownOverlay';
import { PassageText } from '../race/PassageText';
import { TypingInput } from '../race/TypingInput';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Spinner } from '../ui/Spinner';
import { AttackBadge, BossGlow } from './AttackWarning';
import { BossArt } from './BossArt';
import { BossBar, Hearts } from './BossBar';
import { ShieldPrompt } from './ShieldPrompt';

/** A boss fight from the introduction to the last blow; the result is the page's business. */
export function BossPlay({
  game,
  canStart,
}: {
  game: ReturnType<typeof useBossFight>;
  canStart: boolean;
}) {
  const { stage, boss, engine } = game;
  const attack = stage === 'fight' ? (boss?.attack ?? null) : null;
  const locked = stage !== 'fight' || !!attack;
  const warning = stage === 'fight' && !!boss && bossWarning(boss);
  const dispatch = useIgnoreHabitSpace(!!attack, engine.state, engine.dispatch);
  const msLeft = useCountdown(stage === 'countdown' ? game.goAt : null);
  const inputRef = useRef<HTMLInputElement>(null);

  // focus returns to the main input at GO and after each attack
  useEffect(() => {
    if (!locked) inputRef.current?.focus();
  }, [locked]);

  const playing = stage === 'countdown' || stage === 'fight' || stage === 'paused';

  return (
    <>
      {!boss && (
        <Card className="flex items-center gap-3 text-muted">
          <Spinner /> The boss is studying your typing…
        </Card>
      )}

      {boss && stage !== 'over' && (
        <Card className="flex flex-col items-center gap-3">
          <h2 className="font-display text-xl font-semibold">{boss.name}</h2>
          <BossGlow warning={warning}>
            <BossArt kind={bossKind(boss.name)} phase={boss.phase} name={boss.name} />
          </BossGlow>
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
              {canStart && <Button onClick={game.start}>Fight</Button>}
            </>
          )}
        </Card>
      )}

      <p aria-live="assertive" className="sr-only">
        {attack ? `Attack! Type ${attack.word} to block.` : warning ? 'Attack incoming!' : ''}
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
          {warning && <AttackBadge />}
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
            onAction={dispatch}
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
    </>
  );
}

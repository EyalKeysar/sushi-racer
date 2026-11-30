import { useEffect, useRef } from 'react';
import { MYSTERIES, RELICS, type RunAction, type RunState } from '@sushi/shared';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';

/** The quiet screens: a relic to pick, a tea break, or something unexpected. */
export function RunEvent({ run, dispatch }: { run: RunState; dispatch: (a: RunAction) => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), [run.phase]);
  const mystery = run.phase === 'MYSTERY' && run.mystery ? MYSTERIES[run.mystery] : null;
  const title = run.phase === 'REWARD' ? 'Choose a relic' : (mystery?.title ?? 'Tea break');

  return (
    <Card className="flex flex-col items-start gap-3">
      <h2 ref={heading} tabIndex={-1} className="font-display text-2xl font-semibold">
        {title}
      </h2>
      {run.phase === 'TEA' && (
        <>
          <p>A warm cup and a quiet minute.</p>
          <Button onClick={() => dispatch({ type: 'rest' })}>Rest</Button>
        </>
      )}
      {mystery && (
        <>
          <p>{mystery.story}</p>
          {mystery.choices.map((choice, i) => (
            <Button
              key={choice.label}
              variant="secondary"
              disabled={choice.possible?.(run) === false}
              onClick={() => dispatch({ type: 'mystery-choice', choice: i === 0 ? 0 : 1 })}
            >
              {choice.label}
            </Button>
          ))}
        </>
      )}
      {run.phase === 'REWARD' && (
        <>
          {run.offer.map((id) => (
            <div key={id} className="flex flex-wrap items-center gap-3">
              <Button variant="secondary" onClick={() => dispatch({ type: 'pick-relic', id })}>
                Take {RELICS[id].name}
              </Button>
              <span className="text-sm text-muted">{RELICS[id].description}</span>
            </div>
          ))}
          <Button variant="ghost" onClick={() => dispatch({ type: 'pick-relic', id: null })}>
            Take nothing
          </Button>
        </>
      )}
    </Card>
  );
}

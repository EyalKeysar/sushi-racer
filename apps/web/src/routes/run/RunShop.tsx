import { useEffect, useRef } from 'react';
import {
  canBuy,
  curses,
  RELICS,
  SHOP_HEAL,
  shopPrice,
  type RunAction,
  type RunState,
} from '@sushi/shared';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';

/** Three offers, each once. */
export function RunShop({ run, dispatch }: { run: RunState; dispatch: (a: RunAction) => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  const { shop, relics } = run;
  if (!shop) return null;
  const offered = shop.relic ? RELICS[shop.relic] : null;
  const held = curses(relics);

  return (
    <Card className="flex flex-col items-start gap-3">
      <h2 ref={heading} tabIndex={-1} className="font-display text-2xl font-semibold">
        Shop
      </h2>
      {offered && !shop.relicBought && (
        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="secondary"
            disabled={!canBuy(run, 'relic')}
            onClick={() => dispatch({ type: 'buy', item: 'relic' })}
          >
            Buy {offered.name} ({shopPrice('relic', relics)} coins)
          </Button>
          <span className="text-sm text-muted">{offered.description}</span>
        </div>
      )}
      <Button
        variant="secondary"
        disabled={!canBuy(run, 'heal')}
        onClick={() => dispatch({ type: 'buy', item: 'heal' })}
      >
        Eat: {SHOP_HEAL} freshness ({shopPrice('heal', relics)} coins)
      </Button>
      {held.map((id) => (
        <Button
          key={id}
          variant="secondary"
          disabled={!canBuy(run, 'cleanse', id)}
          onClick={() => dispatch({ type: 'buy', item: 'cleanse', curse: id })}
        >
          Remove {RELICS[id].name} ({shopPrice('cleanse', relics)} coins)
        </Button>
      ))}
      <Button onClick={() => dispatch({ type: 'leave-shop' })}>Leave the shop</Button>
    </Card>
  );
}

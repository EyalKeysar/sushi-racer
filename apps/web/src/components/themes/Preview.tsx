import type { CSSProperties } from 'react';
import { makeRacer, THEME_TOKENS, type SushiKind, type ThemeSpec } from '@sushi/shared';
import { Track } from '../race/Track';
import { Button } from '../ui/Button';

const racer = (slot: number, sushi: SushiKind, progressChars: number) =>
  makeRacer({
    racerId: `preview-${slot}`,
    displayName: slot === 0 ? 'You' : 'Maki Bot',
    sushi,
    isBot: slot !== 0,
    slot,
    status: 'RACING',
    progressChars,
    wpm: slot === 0 ? 62 : 48,
  });

const RACERS = [racer(0, 'salmon-nigiri', 55), racer(1, 'tuna-maki', 34)];

/** A small race and some text in the theme being edited. Nothing outside it changes. */
export function Preview({ spec }: { spec: ThemeSpec }) {
  const style = Object.fromEntries(
    THEME_TOKENS.map((token) => [`--sr-${token}`, spec.colors[token]]),
  ) as CSSProperties;

  return (
    <section
      aria-label="Preview"
      data-testid="theme-preview"
      data-belt={spec.belt}
      style={style}
      className={`flex flex-col gap-3 rounded-lg border border-border bg-bg p-3 text-text ${
        spec.scheme === 'dark' ? 'dark' : ''
      }`}
    >
      <div aria-hidden="true">
        <Track
          racers={RACERS}
          you="preview-0"
          status="RACING"
          passageLength={100}
          maxRacers={2}
          showEmptySlots={false}
        />
      </div>
      <div className="rounded-lg border border-border bg-surface p-3">
        <p className="font-mono">
          <span className="text-correct">The sushi </span>
          <span className="bg-error-bg text-error">rolld</span> down the belt.
        </p>
        <p className="text-sm text-muted">Muted text on a card.</p>
        <p className="text-sm font-medium text-link underline">A link</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button>Main button</Button>
        <Button variant="secondary">Other button</Button>
      </div>
    </section>
  );
}

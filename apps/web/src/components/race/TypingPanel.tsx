import { forwardRef } from 'react';
import { accuracy, progressPct, typedLength, wpm, type TextKind } from '@sushi/shared';
import type { TypingEngine } from '../../hooks/useTypingEngine';
import { streakLabel, useTypingStreak } from '../../hooks/useTypingStreak';
import { formatAcc, formatWpm } from '../../lib/format';
import type { Fog } from '../../lib/fog';
import { typedOnly } from '../../lib/typingAnalysis';
import { PassageView } from './PassageView';
import { TypingInput } from './TypingInput';
import { SpeedHeatmap } from './TypingReport';
import { KeyReport } from './KeyReport';
import { SpeedGraph } from './SpeedGraph';

export interface TypingPanelProps {
  engine: TypingEngine;
  locked: boolean;
  /** ms since GO, for the live WPM */
  elapsedMs: number;
  placeholder?: string;
  /** replaces the input (e.g. "Finished! 3rd place") */
  finishedSlot?: React.ReactNode;
  /** show `finishedSlot` although the text is not finished (knocked out) */
  over?: boolean;
  /** Fog of Rice, while the run is on */
  fog?: Fog;
  /** code passages are shown line by line and take Enter */
  kind?: TextKind;
  onBlur?: () => void;
  onFocus?: () => void;
}

/** DESIGN §4.4 passage card body: text, input, live stats. */
export const TypingPanel = forwardRef<HTMLInputElement | null, TypingPanelProps>(
  function TypingPanel(
    { engine, locked, elapsedMs, placeholder, finishedSlot, over, fog, kind, onBlur, onFocus },
    ref,
  ) {
    const { state } = engine;
    const typed = typedLength(state.text, engine.progressChars);
    const liveWpm = elapsedMs < 1000 ? 0 : wpm(typed, elapsedMs);
    const acc = accuracy(state.correctKeystrokes, state.totalKeystrokes);
    const pct = progressPct(engine.progressChars, state.text.length);
    const { streak } = useTypingStreak(state);
    const combo = !state.finished && !over ? streakLabel(streak) : null;

    // DESIGN §4.12 – once finished, the passage becomes a speed heatmap + keyboard report
    const report = state.finished && engine.recording.reachedAt.length > 0;

    return (
      <div className="flex flex-col gap-4">
        {report ? (
          <SpeedHeatmap text={state.text} recording={engine.recording} />
        ) : (
          <PassageView
            kind={kind}
            text={state.text}
            committed={state.committed}
            input={state.input}
            locked={locked}
            finished={state.finished}
            fog={fog}
          />
        )}
        {report && <SpeedGraph recording={typedOnly(state.text, engine.recording)} />}
        {report && <KeyReport text={state.text} recording={engine.recording} />}
        {(state.finished || over) && finishedSlot ? (
          finishedSlot
        ) : (
          <TypingInput
            ref={ref}
            state={state}
            hasError={engine.hasError}
            locked={locked}
            onAction={engine.dispatch}
            multiline={kind === 'code'}
            placeholder={placeholder}
            onBlur={onBlur}
            onFocus={onFocus}
          />
        )}
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted tabular-nums">
          <p aria-live="off">
            {formatWpm(liveWpm)} WPM · {formatAcc(acc)} accuracy · {Math.floor(pct)}%
          </p>
          {combo && (
            <span
              key={streak}
              data-testid="streak-badge"
              className={`streak-pop inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                streak >= 10
                  ? 'bg-primary text-on-primary shadow-card'
                  : streak >= 5
                    ? 'bg-warning-bg text-text'
                    : 'bg-surface-2 text-text'
              }`}
            >
              {combo}
            </span>
          )}
        </div>
      </div>
    );
  },
);

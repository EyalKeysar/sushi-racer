import { useMemo, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { useElementWidth } from '../../hooks/useElementWidth';
import { niceAxis } from '../../lib/chart';
import { formatDuration, formatWpm } from '../../lib/format';
import { SPEED_WINDOW_MS, speedSeries, type TypingRecording } from '../../lib/typingAnalysis';

const HEIGHT = 200;
const PAD = { left: 36, right: 16, top: 12, bottom: 24 };

/** DESIGN §4.12 – how fast you were typing at each moment of the race. */
export function SpeedGraph({ recording }: { recording: TypingRecording }) {
  const [ref, measured] = useElementWidth<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);
  const series = useMemo(() => speedSeries(recording.reachedAt), [recording]);
  if (!series) return null;

  const { points, average, startMs, endMs } = series;
  const width = measured || 600;
  const plotW = width - PAD.left - PAD.right;
  const plotH = HEIGHT - PAD.top - PAD.bottom;
  const { top, ticks } = niceAxis(Math.max(average, ...points.map((p) => p.wpm)), 20, 8);
  const x = (t: number) => PAD.left + ((t - startMs) / (endMs - startMs)) * plotW;
  const y = (v: number) => PAD.top + plotH - (v / top) * plotH;

  const peak = points.reduce((a, b) => (b.wpm > a.wpm ? b : a));
  const slowest = points.reduce((a, b) => (b.wpm < a.wpm ? b : a));
  const describe = (p: { t: number; wpm: number }) =>
    `${formatDuration(p.t)} · ${formatWpm(p.wpm)} WPM`;
  const shown = active === null ? undefined : points[active];

  function pick(e: PointerEvent<SVGSVGElement>) {
    const px = e.clientX - e.currentTarget.getBoundingClientRect().left;
    let best = 0;
    for (let i = 1; i < points.length; i++) {
      if (Math.abs(x(points[i]!.t) - px) < Math.abs(x(points[best]!.t) - px)) best = i;
    }
    setActive(best);
  }

  function onKeyDown(e: KeyboardEvent) {
    const last = points.length - 1;
    const from = active ?? 0;
    const next = { ArrowLeft: from - 1, ArrowRight: from + 1, Home: 0, End: last }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    setActive(Math.min(last, Math.max(0, next)));
  }

  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-sm font-semibold">Speed over time</h3>
      <div ref={ref} className="relative w-full">
        <svg
          width="100%"
          height={HEIGHT}
          tabIndex={0}
          role="img"
          aria-label={`Speed over time. Average ${formatWpm(average)} WPM. Fastest ${describe(peak)}. Slowest ${describe(slowest)}. Use the arrow keys to step through.`}
          onPointerMove={pick}
          onPointerDown={pick}
          onPointerLeave={() => setActive(null)}
          onKeyDown={onKeyDown}
          onBlur={() => setActive(null)}
          className="touch-pan-y rounded-sm"
        >
          {ticks.map((v) => (
            <g key={v}>
              <line
                x1={PAD.left}
                x2={width - PAD.right}
                y1={y(v)}
                y2={y(v)}
                stroke="var(--sr-border)"
              />
              <text
                x={PAD.left - 6}
                y={y(v) + 4}
                textAnchor="end"
                fontSize={12}
                fill="var(--sr-text-muted)"
              >
                {v}
              </text>
            </g>
          ))}
          {[startMs, (startMs + endMs) / 2, endMs].map((t, i) => (
            <text
              key={i}
              x={x(t)}
              y={HEIGHT - 6}
              textAnchor={i === 0 ? 'start' : i === 1 ? 'middle' : 'end'}
              fontSize={12}
              fill="var(--sr-text-muted)"
            >
              {formatDuration(t)}
            </text>
          ))}
          <line
            data-testid="average-line"
            x1={PAD.left}
            x2={width - PAD.right}
            y1={y(average)}
            y2={y(average)}
            stroke="var(--sr-text-muted)"
            strokeDasharray="6 4"
          />
          <polyline
            data-testid="speed-line"
            fill="none"
            stroke="var(--sr-primary)"
            strokeWidth={2.5}
            strokeLinejoin="round"
            strokeLinecap="round"
            points={points.map((p) => `${x(p.t)},${y(p.wpm)}`).join(' ')}
          />
          {points.length === 1 && (
            <circle cx={x(peak.t)} cy={y(peak.wpm)} r={4} fill="var(--sr-primary)" />
          )}
          {shown && (
            <g>
              <line
                x1={x(shown.t)}
                x2={x(shown.t)}
                y1={PAD.top}
                y2={PAD.top + plotH}
                stroke="var(--sr-text-muted)"
              />
              <circle
                cx={x(shown.t)}
                cy={y(shown.wpm)}
                r={5}
                fill="var(--sr-primary)"
                stroke="var(--sr-surface)"
                strokeWidth={2}
              />
            </g>
          )}
        </svg>
        {shown && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-0 -translate-x-1/2 rounded-md border border-border bg-surface px-2 py-1 text-xs whitespace-nowrap tabular-nums shadow-raised"
            style={{ left: Math.min(width - 56, Math.max(56, x(shown.t))) }}
          >
            {describe(shown)}
          </div>
        )}
        <span className="sr-only" aria-live="polite">
          {shown ? describe(shown) : ''}
        </span>
      </div>
      <p className="text-xs text-muted">
        Line: your speed over the previous {SPEED_WINDOW_MS / 1000} seconds. Dashed: your average (
        {formatWpm(average)} WPM).
      </p>
    </div>
  );
}

import { useState } from 'react';
import type { ProfileDTO } from '@sushi/shared';
import { useElementWidth } from '../../hooks/useElementWidth';
import { formatDateTime, formatWpm, MODE_LABELS } from '../../lib/format';

const HEIGHT = 220;
const PAD = { left: 36, right: 12, top: 12, bottom: 12 };
const STEP = 20;
const MAX_STEPS = 12;

/** DESIGN §4.9 – hand-written SVG line chart of the last 50 finished races. */
export function WpmChart({ points }: { points: ProfileDTO['chart'] }) {
  const [ref, measured] = useElementWidth<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);
  const width = measured || 600;
  const max = Math.max(0, ...points.map((p) => p.wpm));
  // every 20 WPM; widen the step only when that would crowd the axis (above 240 WPM)
  const step = STEP * Math.max(1, Math.ceil(max / (STEP * MAX_STEPS)));
  const top = Math.max(step, Math.ceil(max / step) * step);
  const plotW = width - PAD.left - PAD.right;
  const plotH = HEIGHT - PAD.top - PAD.bottom;
  const x = (i: number) =>
    PAD.left + (points.length === 1 ? plotW / 2 : (i / (points.length - 1)) * plotW);
  const y = (wpm: number) => PAD.top + plotH - (wpm / top) * plotH;
  const label = (p: ProfileDTO['chart'][number]) =>
    `${formatWpm(p.wpm)} WPM · ${formatDateTime(p.createdAt)} · ${MODE_LABELS[p.mode]}`;
  const gridlines = Array.from({ length: top / step + 1 }, (_, i) => i * step);
  const shown = active === null ? undefined : points[active];

  return (
    <div ref={ref} className="relative w-full">
      {points.length === 0 ? (
        <p className="text-muted">No races yet.</p>
      ) : (
        <>
          <svg width="100%" height={HEIGHT} role="group" aria-label="WPM history, oldest to newest">
            {gridlines.map((g) => (
              <g key={g} aria-hidden="true">
                <line
                  x1={PAD.left}
                  x2={width - PAD.right}
                  y1={y(g)}
                  y2={y(g)}
                  stroke="var(--sr-border)"
                  strokeWidth={1}
                />
                <text
                  x={PAD.left - 6}
                  y={y(g) + 4}
                  textAnchor="end"
                  fontSize={12}
                  fill="var(--sr-text-muted)"
                >
                  {g}
                </text>
              </g>
            ))}
            <polyline
              aria-hidden="true"
              fill="none"
              stroke="var(--sr-primary)"
              strokeWidth={2}
              opacity={0.4}
              points={points.map((p, i) => `${x(i)},${y(p.wpm)}`).join(' ')}
            />
            {points.map((p, i) => {
              const hollow = p.mode === 'PRACTICE';
              return (
                <circle
                  key={`${p.createdAt}-${i}`}
                  data-testid="chart-point"
                  cx={x(i)}
                  cy={y(p.wpm)}
                  r={4}
                  fill={hollow ? 'var(--sr-surface)' : 'var(--sr-primary)'}
                  stroke="var(--sr-primary)"
                  strokeWidth={hollow ? 2 : 0}
                  data-hollow={hollow || undefined}
                  tabIndex={0}
                  role="img"
                  aria-label={label(p)}
                  onMouseEnter={() => setActive(i)}
                  onMouseLeave={() => setActive(null)}
                  onFocus={() => setActive(i)}
                  onBlur={() => setActive(null)}
                />
              );
            })}
          </svg>
          {shown && active !== null && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded-md border border-border bg-surface px-2 py-1 text-xs whitespace-nowrap shadow-raised"
              style={{
                left: Math.min(width - 90, Math.max(90, x(active))),
                top: y(shown.wpm) - 8,
              }}
            >
              {label(shown)}
            </div>
          )}
          <p className="mt-1 text-xs text-muted">
            Oldest → newest. Filled dots are races, hollow dots are practice.
          </p>
        </>
      )}
    </div>
  );
}

import { useMemo } from 'react';
import { useTheme } from '../../context/PrefsContext';
import {
  heatFill,
  heatText,
  KEY_ROWS,
  keyStats,
  speedScale,
  wordSpeeds,
  type TypingRecording,
} from '../../lib/typingAnalysis';

/** DESIGN §4.12 – speed heatmap over the passage (replaces the all-green finished text). */
export function SpeedHeatmap({ text, recording }: { text: string; recording: TypingRecording }) {
  const dark = useTheme() === 'dark';
  const words = useMemo(() => wordSpeeds(text, recording.reachedAt), [text, recording]);
  const scale = useMemo(() => speedScale(words.map((w) => w.wpm)), [words]);
  const byStart = new Map(words.map((w) => [w.start, w]));

  const slowest = [...words].sort((a, b) => a.wpm - b.wpm)[0];
  const fastest = [...words].sort((a, b) => b.wpm - a.wpm)[0];

  const parts: React.ReactNode[] = [];
  let i = 0;
  while (i < text.length) {
    const w = byStart.get(i);
    if (w) {
      parts.push(
        <span
          key={i}
          data-testid="heat-word"
          title={`${Math.round(w.wpm)} WPM`}
          style={{ color: heatText(scale(w.wpm), dark) }}
          className="rounded-[2px] hover:bg-surface-2"
        >
          {w.word}
        </span>,
      );
      i = w.end;
    } else {
      parts.push(text[i]);
      i++;
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <p className="font-mono text-[1.125rem] leading-[1.875rem] whitespace-pre-wrap sm:text-[1.375rem] sm:leading-[2.375rem]">
        {parts}
      </p>
      <HeatLegend dark={dark} />
      {slowest && fastest && (
        <p className="sr-only">
          Fastest word: {fastest.word} at {Math.round(fastest.wpm)} words per minute. Slowest word:{' '}
          {slowest.word} at {Math.round(slowest.wpm)} words per minute.
        </p>
      )}
    </div>
  );
}

function HeatLegend({ dark }: { dark: boolean }) {
  const stops = [0, 0.25, 0.5, 0.75, 1].map((t) => heatFill(t, dark)).join(', ');
  return (
    <div className="flex items-center gap-2 text-xs text-muted" aria-hidden="true">
      <span>Slower</span>
      <span
        className="h-2 w-32 rounded-full"
        style={{ backgroundImage: `linear-gradient(90deg, ${stops})` }}
      />
      <span>Faster</span>
    </div>
  );
}

/** DESIGN §4.12 – QWERTY keyboard coloured by per-key speed, labelled with error %. */
export function KeyboardHeatmap({ text, recording }: { text: string; recording: TypingRecording }) {
  const dark = useTheme() === 'dark';
  const stats = useMemo(() => keyStats(text, recording), [text, recording]);
  const scale = useMemo(
    () =>
      speedScale(
        [...stats.values()].map((s) => s.avgMs).filter((v): v is number => v !== null),
        false,
      ),
    [stats],
  );

  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-sm font-semibold">Your keys</h3>
      <div className="flex flex-col items-center gap-1 overflow-x-auto" role="list">
        {KEY_ROWS.map((row, r) => (
          <div key={r} className="flex gap-1" style={{ paddingLeft: r === 0 ? 0 : r * 10 }}>
            {row.map((k) => {
              const s = stats.get(k);
              const used = !!s && (s.attempts > 0 || s.avgMs !== null);
              const label = k === 'space' ? 'Space' : k.toUpperCase();
              const desc = used
                ? `${label}: ${s.attempts} presses, ${s.errors} missed (${Math.round(s.errorPct)}%)${
                    s.avgMs !== null ? `, ${Math.round(s.avgMs)} ms average` : ''
                  }`
                : `${label}: not used`;
              return (
                <div
                  key={k}
                  role="listitem"
                  aria-label={desc}
                  title={desc}
                  data-testid={`key-${k}`}
                  className={`flex h-11 flex-col items-center justify-center rounded-md border text-xs leading-tight ${
                    k === 'space' ? 'w-64' : 'w-10'
                  } ${used ? 'border-transparent text-text' : 'border-border bg-surface-2 text-muted opacity-60'}`}
                  style={
                    used && s.avgMs !== null
                      ? { backgroundColor: heatFill(scale(s.avgMs), dark) }
                      : undefined
                  }
                >
                  <span className="font-mono text-sm font-semibold">{label}</span>
                  {used && s.attempts > 0 && (
                    <span className={s.errors > 0 ? 'font-semibold' : 'opacity-70'}>
                      {Math.round(s.errorPct)}%
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </div>
      <p className="text-xs text-muted">
        Colour = your average speed on that key. Number = how often you missed it.
      </p>
    </div>
  );
}

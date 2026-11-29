import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { correctPrefixLength, currentSegment, segmentEnd } from '@sushi/shared';
import { isWordHidden, type Fog } from '../../lib/fog';

export interface PassageTextProps {
  text: string;
  committed: number;
  input: string;
  /** before GO: dimmed */
  locked?: boolean;
  finished?: boolean;
  /** Fog of Rice: hide words that are not typed yet */
  fog?: Fog;
}

const LINE_PX_FALLBACK = 38;
/** caret glide time follows the gap between keystrokes, within these limits (DESIGN §5) */
const GLIDE_MIN_MS = 80;
const GLIDE_MAX_MS = 160;

interface Caret {
  left: number;
  top: number;
  height: number;
  glideMs: number;
}

interface Seg {
  start: number;
  word: string;
  /** true when the segment ends with a space */
  space: boolean;
}

function splitSegments(text: string): Seg[] {
  const out: Seg[] = [];
  let i = 0;
  while (i < text.length) {
    const end = segmentEnd(text, i);
    const raw = text.slice(i, end);
    const space = raw.endsWith(' ');
    out.push({ start: i, word: space ? raw.slice(0, -1) : raw, space });
    i = end;
  }
  return out;
}

/** DESIGN §5 – per-character colouring, caret, current-word underline, auto-scroll. */
export function PassageText({
  text,
  committed,
  input,
  locked = false,
  finished = false,
  fog,
}: PassageTextProps) {
  const nextWordId = useId();
  const segments = useMemo(() => splitSegments(text), [text]);
  const seg = currentSegment(text, committed);
  const cp = correctPrefixLength(input, seg);
  const progress = committed + cp;
  const inError = cp < input.length;
  const errorEnd = inError ? Math.min(text.length, committed + input.length) : progress;
  const caretIndex = inError ? progress : committed + input.length;
  const wordEnd = committed + (seg.endsWith(' ') ? seg.length - 1 : seg.length);
  const currentWord = segments.findIndex((s) => s.start >= committed);

  const innerRef = useRef<HTMLDivElement>(null);
  const [caret, setCaret] = useState<Caret | null>(null);
  const [shift, setShift] = useState(0);
  const lastCaret = useRef<(Caret & { text: string; at: number }) | null>(null);

  useLayoutEffect(() => {
    const inner = innerRef.current;
    if (!inner) return;
    const measure = () => {
      if (finished || caretIndex >= text.length) {
        lastCaret.current = null;
        setCaret(null);
        return;
      }
      const el = inner.querySelector<HTMLElement>(`[data-i="${caretIndex}"]`);
      if (!el) return;
      const lh = parseFloat(getComputedStyle(inner).lineHeight) || LINE_PX_FALLBACK;
      const line = Math.round((el.offsetTop + el.offsetHeight / 2 - lh / 2) / lh);
      setShift(Math.max(0, line - 1) * lh);
      const left = el.offsetLeft;
      const top = Math.max(0, line) * lh;
      const prev = lastCaret.current;
      if (prev && prev.text === text && prev.left === left && prev.top === top) return;
      const now = performance.now();
      // glide along a line at the pace of the typing; jump to a new line or a new passage
      const sameLine = prev !== null && prev.text === text && prev.top === top;
      const glideMs = sameLine ? Math.min(GLIDE_MAX_MS, Math.max(GLIDE_MIN_MS, now - prev.at)) : 0;
      const next = { left, top, height: lh, glideMs };
      lastCaret.current = { ...next, text, at: now };
      setCaret(next);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(inner);
    return () => ro.disconnect();
  }, [caretIndex, finished, text]);

  function charClass(i: number, hidden: boolean): string {
    if (i < progress || finished) return 'text-correct';
    // wrong keys always show
    if (inError && i < errorEnd) return 'text-error bg-error-bg rounded-[2px]';
    // a hidden character keeps its width, marked by a dotted line
    return hidden ? 'text-transparent border-b-2 border-dotted border-muted' : 'text-text';
  }

  function renderChar(i: number, ch: string, hidden = false) {
    const isErrorSpace = ch === ' ' && inError && i >= progress && i < errorEnd;
    const underline = !finished && i >= committed && i < wordEnd;
    return (
      <span
        key={i}
        data-i={i}
        className={`${charClass(i, hidden)} ${fog ? 'transition-colors duration-300' : ''} ${
          underline ? 'underline decoration-muted decoration-2 underline-offset-[6px]' : ''
        }`}
      >
        {isErrorSpace ? '·' : ch}
      </span>
    );
  }

  return (
    <div
      className={`relative max-h-[7.5rem] overflow-hidden font-mono text-[1.125rem] leading-[1.875rem] sm:max-h-[9.5rem] sm:text-[1.375rem] sm:leading-[2.375rem] ${
        locked ? 'opacity-55' : ''
      }`}
    >
      <p aria-label="Passage to type" aria-describedby={nextWordId} className="sr-only">
        {text}
      </p>
      {/* DESIGN §9 – updated once per committed word, not per keystroke */}
      <span id={nextWordId} className="sr-only">
        {finished || committed >= text.length ? '' : `Next word: ${seg.trim()}`}
      </span>
      <div
        ref={innerRef}
        aria-hidden="true"
        className="relative transition-transform duration-[120ms]"
        style={{ transform: `translateY(-${shift}px)` }}
      >
        {segments.map((s, word) => {
          const hidden =
            !!fog && !finished && isWordHidden(fog.level, word, currentWord, fog.msSinceGo);
          return (
            <span key={s.start}>
              <span className="whitespace-nowrap">
                {s.word.split('').map((ch, k) => renderChar(s.start + k, ch, hidden))}
              </span>
              {s.space && renderChar(s.start + s.word.length, ' ')}
            </span>
          );
        })}
        {caret && !locked && (
          // the outer element stays mounted so it can glide between characters
          <span
            data-testid="caret"
            className="pointer-events-none absolute top-0 left-0 w-[2px] will-change-transform"
            style={{
              height: caret.height * 0.8,
              transform: `translate(${caret.left - 1}px, ${caret.top + caret.height * 0.1}px)`,
              transition: `transform ${caret.glideMs}ms linear`,
            }}
          >
            {/* remounted on each move, which restarts the idle blink */}
            <span
              key={caretIndex}
              className={`block h-full w-full rounded-full ${
                inError ? 'bg-error' : 'bg-primary caret-blink'
              }`}
            />
          </span>
        )}
      </div>
    </div>
  );
}

import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { correctPrefixLength, currentSegment } from '@sushi/shared';

/** What `PassageText` and `CodeText` share: where you are, character colours and the caret. */

const LINE_PX_FALLBACK = 38;
/** caret glide time follows the gap between keystrokes, within these limits (DESIGN §5) */
const GLIDE_MIN_MS = 80;
const GLIDE_MAX_MS = 160;

export interface Position {
  /** the segment being typed */
  seg: string;
  /** characters typed correctly */
  progress: number;
  inError: boolean;
  /** end (exclusive) of the wrongly typed characters */
  errorEnd: number;
  caretIndex: number;
}

export function position(text: string, committed: number, input: string): Position {
  const seg = currentSegment(text, committed);
  const cp = correctPrefixLength(input, seg);
  const progress = committed + cp;
  const inError = cp < input.length;
  return {
    seg,
    progress,
    inError,
    errorEnd: inError ? Math.min(text.length, committed + input.length) : progress,
    caretIndex: inError ? progress : committed + input.length,
  };
}

export function charClass(at: Position, i: number, finished: boolean, hidden: boolean): string {
  if (i < at.progress || finished) return 'text-correct';
  // wrong keys always show
  if (at.inError && i < at.errorEnd) return 'text-error bg-error-bg rounded-[2px]';
  // a hidden character keeps its width, marked by a dotted line
  return hidden ? 'text-transparent border-b-2 border-dotted border-muted' : 'text-text';
}

interface Caret {
  left: number;
  top: number;
  height: number;
  glideMs: number;
}

/**
 * Measures the character at `caretIndex` (an element with `data-i`) inside `inner`: where to draw
 * the caret, and how far to shift the text so `linesAbove` lines stay above the current one.
 */
export function useCaret(
  inner: RefObject<HTMLDivElement | null>,
  { text, caretIndex, finished, linesAbove }: CaretOptions,
) {
  const [caret, setCaret] = useState<Caret | null>(null);
  const [shift, setShift] = useState(0);
  const lastCaret = useRef<(Caret & { text: string; at: number }) | null>(null);

  useLayoutEffect(() => {
    const el = inner.current;
    if (!el) return;
    const measure = () => {
      if (finished || caretIndex >= text.length) {
        lastCaret.current = null;
        setCaret(null);
        return;
      }
      const char = el.querySelector<HTMLElement>(`[data-i="${caretIndex}"]`);
      if (!char) return;
      const lh = parseFloat(getComputedStyle(el).lineHeight) || LINE_PX_FALLBACK;
      const line = Math.round((char.offsetTop + char.offsetHeight / 2 - lh / 2) / lh);
      setShift(Math.max(0, line - linesAbove) * lh);
      const left = char.offsetLeft;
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
    ro.observe(el);
    return () => ro.disconnect();
  }, [inner, caretIndex, finished, text, linesAbove]);

  return { caret, shift };
}

interface CaretOptions {
  text: string;
  caretIndex: number;
  finished: boolean;
  linesAbove: number;
}

export function CaretMark({
  caret,
  caretIndex,
  inError,
}: {
  caret: Caret;
  caretIndex: number;
  inError: boolean;
}) {
  return (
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
  );
}

import { useId, useMemo, useRef } from 'react';
import { segmentEnd } from '@sushi/shared';
import { isWordHidden, type Fog } from '../../lib/fog';
import { CaretMark, charClass, position, useCaret } from './typedText';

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
  const at = position(text, committed, input);
  const { seg, progress, inError, caretIndex } = at;
  const wordEnd = committed + (seg.endsWith(' ') ? seg.length - 1 : seg.length);
  const currentWord = segments.findIndex((s) => s.start >= committed);

  const innerRef = useRef<HTMLDivElement>(null);
  const { caret, shift } = useCaret(innerRef, { text, caretIndex, finished, linesAbove: 1 });

  function renderChar(i: number, ch: string, hidden = false) {
    const isErrorSpace = ch === ' ' && inError && i >= progress && i < at.errorEnd;
    const underline = !finished && i >= committed && i < wordEnd;
    return (
      <span
        key={i}
        data-i={i}
        className={`${charClass(at, i, finished, hidden)} ${
          fog ? 'transition-colors duration-300' : ''
        } ${underline ? 'underline decoration-muted decoration-2 underline-offset-[6px]' : ''}`}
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
        {caret && !locked && <CaretMark caret={caret} caretIndex={caretIndex} inError={inError} />}
      </div>
    </div>
  );
}

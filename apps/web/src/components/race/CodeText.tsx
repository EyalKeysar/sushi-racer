import { useId, useMemo, useRef } from 'react';
import { isWordHidden } from '../../lib/fog';
import type { PassageTextProps } from './PassageText';
import { CaretMark, charClass, position, useCaret } from './typedText';

/** for each character, the number of its word (-1 for spaces and newlines), and the word ends */
function words(text: string) {
  const wordAt = Array<number>(text.length).fill(-1);
  const ends: number[] = [];
  for (const m of text.matchAll(/\S+/g)) {
    for (let i = m.index; i < m.index + m[0].length; i++) wordAt[i] = ends.length;
    ends.push(m.index + m[0].length);
  }
  return { wordAt, ends };
}

/** the start index and characters of each line, newline included */
function lines(text: string) {
  let start = 0;
  return text.split('\n').map((line, n, all) => {
    const chars = n < all.length - 1 ? `${line}\n` : line;
    const out = { start, chars };
    start += chars.length;
    return out;
  });
}

function nextHint(seg: string): string {
  const word = seg.trim();
  if (!seg.endsWith('\n')) return `Next word: ${word}`;
  return word ? `Next word: ${word}, then Enter` : 'Next: Enter';
}

/**
 * Code passages: line numbers, the current line marked, ⏎ where Enter is still to be typed, and
 * the same colouring, caret and fog as prose.
 */
export function CodeText({
  text,
  committed,
  input,
  locked = false,
  finished = false,
  fog,
}: PassageTextProps) {
  const nextId = useId();
  const rows = useMemo(() => lines(text), [text]);
  const { wordAt, ends } = useMemo(() => words(text), [text]);
  const at = position(text, committed, input);
  const { seg, progress, inError, caretIndex } = at;
  const found = ends.findIndex((end) => end > committed);
  const currentWord = found === -1 ? ends.length : found;
  const wordEnd = committed + seg.replace(/[ \n]$/, '').length;

  const innerRef = useRef<HTMLDivElement>(null);
  const { caret, shift } = useCaret(innerRef, { text, caretIndex, finished, linesAbove: 3 });

  function renderChar(i: number, ch: string) {
    const word = wordAt[i] ?? -1;
    const hidden =
      !!fog && !finished && word >= 0 && isWordHidden(fog.level, word, currentWord, fog.msSinceGo);
    const wrong = inError && i >= progress && i < at.errorEnd;
    const underline = !finished && i >= committed && i < wordEnd;
    let shown = ch;
    if (ch === '\n') shown = !finished && i >= progress ? '⏎' : '';
    else if (ch === ' ' && wrong) shown = '·';
    return (
      <span
        key={i}
        data-i={i}
        className={`${charClass(at, i, finished, hidden)} ${
          fog ? 'transition-colors duration-300' : ''
        } ${underline ? 'underline decoration-muted decoration-2 underline-offset-[6px]' : ''}`}
      >
        {shown}
      </span>
    );
  }

  return (
    <div
      data-testid="code-text"
      className={`relative max-h-[15rem] overflow-x-auto overflow-y-hidden font-mono text-[1rem] leading-[1.875rem] ${
        locked ? 'opacity-55' : ''
      }`}
    >
      <p aria-label="Passage to type" aria-describedby={nextId} className="sr-only">
        {text}
      </p>
      {/* updated once per committed word, not per keystroke */}
      <span id={nextId} className="sr-only">
        {finished || committed >= text.length ? '' : nextHint(seg)}
      </span>
      <div
        ref={innerRef}
        aria-hidden="true"
        className="relative w-max min-w-full transition-transform duration-[120ms]"
        style={{ transform: `translateY(-${shift}px)` }}
      >
        {rows.map((row, n) => {
          const current =
            !finished && caretIndex >= row.start && caretIndex < row.start + row.chars.length;
          return (
            <div
              key={row.start}
              data-testid={`line-${n + 1}`}
              data-current={current || undefined}
              className={`flex rounded-sm ${current ? 'bg-surface-2' : ''}`}
            >
              <span className="w-10 shrink-0 pr-3 text-right text-muted select-none">{n + 1}</span>
              <span className="min-h-[1.875rem] whitespace-pre">
                {row.chars.split('').map((ch, k) => renderChar(row.start + k, ch))}
              </span>
            </div>
          );
        })}
        {caret && !locked && <CaretMark caret={caret} caretIndex={caretIndex} inError={inError} />}
      </div>
    </div>
  );
}

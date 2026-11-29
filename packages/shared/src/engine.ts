import { MAX_ERROR_CHARS } from './constants';

export interface EngineState {
  text: string;
  /** locked chars (always a segment boundary) */
  committed: number;
  /** current input box value */
  input: string;
  finished: boolean;
  totalKeystrokes: number;
  correctKeystrokes: number;
  lastEvent:
    'none' | 'correct' | 'error' | 'error-start' | 'blocked' | 'commit' | 'finish' | 'delete';
}

export type EngineAction =
  { type: 'insert'; char: string } | { type: 'backspace' } | { type: 'clearWord' };

/** Index right after the current segment (after its trailing space, or text.length). */
export function segmentEnd(text: string, committed: number): number {
  const space = text.indexOf(' ', committed);
  return space === -1 ? text.length : space + 1;
}

export function currentSegment(text: string, committed: number): string {
  return text.slice(committed, segmentEnd(text, committed));
}

/** All valid `committed` values: 0, the index after each space, and text.length. */
export function segmentBoundaries(text: string): number[] {
  const out = [0];
  for (let i = 0; i < text.length; i++) if (text[i] === ' ') out.push(i + 1);
  if (out[out.length - 1] !== text.length) out.push(text.length);
  return out;
}

export function correctPrefixLength(input: string, segment: string): number {
  let i = 0;
  while (i < input.length && i < segment.length && input[i] === segment[i]) i++;
  return i;
}

export function hasError(s: EngineState): boolean {
  return !currentSegment(s.text, s.committed).startsWith(s.input);
}

export function progressChars(s: EngineState): number {
  return s.committed + correctPrefixLength(s.input, currentSegment(s.text, s.committed));
}

export function createEngine(text: string, committed = 0): EngineState {
  return {
    text,
    committed,
    input: '',
    finished: text.length > 0 && committed >= text.length,
    totalKeystrokes: 0,
    correctKeystrokes: 0,
    lastEvent: 'none',
  };
}

export function restoreEngine(
  text: string,
  snap: { committed: number; totalKeystrokes: number; correctKeystrokes: number },
): EngineState {
  return {
    ...createEngine(text, snap.committed),
    totalKeystrokes: snap.totalKeystrokes,
    correctKeystrokes: snap.correctKeystrokes,
  };
}

/** Adds text to a running engine (endless modes). Pass chunks that end with a space. */
export function appendText(s: EngineState, more: string): EngineState {
  return { ...s, text: s.text + more, finished: false };
}

export function reduce(s: EngineState, a: EngineAction): EngineState {
  if (s.finished) return s;

  if (a.type === 'backspace') {
    if (s.input === '') return { ...s, lastEvent: 'none' };
    return { ...s, input: s.input.slice(0, -1), lastEvent: 'delete' };
  }

  if (a.type === 'clearWord') {
    if (s.input === '') return s;
    return { ...s, input: '', lastEvent: 'delete' };
  }

  if (a.char.length !== 1) return s;

  const seg = currentSegment(s.text, s.committed);
  const cp = correctPrefixLength(s.input, seg);
  const errorFree = cp === s.input.length;
  const totalKeystrokes = s.totalKeystrokes + 1;

  if (!errorFree && s.input.length >= cp + MAX_ERROR_CHARS) {
    return { ...s, totalKeystrokes, lastEvent: 'blocked' };
  }

  const correct = errorFree && a.char === seg[s.input.length];
  const correctKeystrokes = s.correctKeystrokes + (correct ? 1 : 0);
  const input = s.input + a.char;

  if (input === seg) {
    const committed = s.committed + seg.length;
    const finished = committed === s.text.length;
    return {
      ...s,
      committed,
      input: '',
      finished,
      totalKeystrokes,
      correctKeystrokes,
      lastEvent: finished ? 'finish' : 'commit',
    };
  }

  return {
    ...s,
    input,
    totalKeystrokes,
    correctKeystrokes,
    lastEvent: correct ? 'correct' : errorFree ? 'error-start' : 'error',
  };
}

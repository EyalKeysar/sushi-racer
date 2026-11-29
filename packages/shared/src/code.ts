import type { TextKind } from './types';

/**
 * Code passages. Indentation (the spaces that open a line) is filled in for the typist, so it
 * never counts toward speed.
 */

/** true for every index of `text` that is indentation */
export function indentMask(text: string): boolean[] {
  const mask: boolean[] = [];
  let opening = true;
  for (const char of text) {
    const indent: boolean = opening && char === ' ';
    mask.push(indent);
    opening = char === '\n' || indent;
  }
  return mask;
}

/** The characters before `progress` that have to be typed. */
export function typedLength(text: string, progress: number): number {
  return indentMask(text)
    .slice(0, Math.max(0, progress))
    .filter((indent) => !indent).length;
}

/** The text without its indentation: what actually gets typed. */
export function stripIndent(text: string): string {
  const mask = indentMask(text);
  return [...text].filter((_, i) => !mask[i]).join('');
}

/**
 * Maps a position in the stripped text back: the index of that character in `text`, so any
 * indentation before it is already done. The end maps to the end.
 */
export function rawIndex(text: string, strippedIndex: number): number {
  const mask = indentMask(text);
  let seen = 0;
  for (let i = 0; i < mask.length; i++) {
    if (mask[i]) continue;
    if (seen === strippedIndex) return i;
    seen++;
  }
  return text.length;
}

/** The characters WPM is computed from: everything for prose, typed ones for code. */
export function typedChars(passage: { text: string; kind: TextKind }, progress: number): number {
  return passage.kind === 'code' ? typedLength(passage.text, progress) : progress;
}

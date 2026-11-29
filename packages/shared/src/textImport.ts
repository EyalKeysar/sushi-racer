import { STUDIO_PASSAGE_MAX_CHARS, STUDIO_PASSAGE_MIN_CHARS } from './constants';

/** Turning a pasted book or document into passages. */

/** Drops the Project Gutenberg header and licence around a book. */
export function stripGutenberg(raw: string): string {
  const lines = raw.split(/\r?\n/);
  const start = lines.findIndex((l) => l.includes('*** START OF'));
  const body = lines.slice(start + 1);
  const end = body.findIndex((l) => l.includes('*** END OF'));
  return (end === -1 ? body : body.slice(0, end)).join('\n');
}

/** Plain printable ASCII on one line: straight quotes, no accents, single spaces. */
export function normalizeText(raw: string): string {
  return raw
    .replace(/[‘’‚‛′]/g, "'")
    .replace(/[“”„‟″]/g, '"')
    .replace(/[–—]/g, '-')
    .replace(/…/g, '...')
    .normalize('NFKD')
    .replace(/\s+/g, ' ')
    .replace(/[^\x20-\x7E]/g, '')
    .replace(/ {2,}/g, ' ')
    .trim();
}

export interface SplitResult {
  passages: string[];
  /** sentences that did not fit into a passage */
  dropped: number;
}

/** Packs whole sentences into passages of a comfortable length, in order. */
export function splitPassages(text: string): SplitResult {
  // after . ! or ? (and a closing quote or bracket), at a space
  const sentences = text.split(/(?<=[.!?]["')\]]?) /).filter((s) => s !== '');
  const passages: string[] = [];
  let dropped = 0;
  let current: string[] = [];
  let length = 0;

  const close = () => {
    if (length >= STUDIO_PASSAGE_MIN_CHARS) passages.push(current.join(' '));
    else dropped += current.length;
    current = [];
    length = 0;
  };

  for (const s of sentences) {
    if (s.length > STUDIO_PASSAGE_MAX_CHARS) {
      close();
      dropped++;
      continue;
    }
    if (current.length && length + 1 + s.length > STUDIO_PASSAGE_MAX_CHARS) close();
    length += (current.length ? 1 : 0) + s.length;
    current.push(s);
  }
  close();
  return { passages, dropped };
}

/** 1 (easy) to 5 (hard), from word length, punctuation, capitals, digits and rare letters. */
export function difficulty(text: string): number {
  const length = text.length || 1;
  const count = (re: RegExp) => text.match(re)?.length ?? 0;
  const words = text.split(/\s+/).filter(Boolean).length || 1;
  const w = count(/[A-Za-z]/g) / words;
  const p = count(/[^A-Za-z0-9\s]/g) / length;
  const u = count(/[A-Z]/g) / length;
  const d = count(/[0-9]/g) / length;
  const r = count(/[jqxzkv]/gi) / length;
  const score = 1 + Math.floor((w - 3.5) * 1.2 + p * 20 + u * 15 + d * 40 + r * 15);
  return Math.min(5, Math.max(1, score));
}

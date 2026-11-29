import {
  PASSAGE_MAX_CHARS,
  PASSAGE_MIN_CHARS,
  SNIPPET_MAX_CHARS,
  SNIPPET_MAX_LINES,
  SNIPPET_MIN_CHARS,
} from './constants';

/** The rules every prose passage follows, for the seed files and the studio. */

const ASCII = /^[\x20-\x7E]+$/;

/** The first problem with a code passage, or null if it is fine. */
export function validateSnippet(p: { text: string }): string | null {
  if (p.text.includes('\t')) return 'code must not contain tabs';
  if (!/^[\x20-\x7E\n]*$/.test(p.text)) return 'code must be printable ASCII';
  if (p.text.length < SNIPPET_MIN_CHARS || p.text.length > SNIPPET_MAX_CHARS) {
    return `code length must be ${SNIPPET_MIN_CHARS}–${SNIPPET_MAX_CHARS}`;
  }
  const lines = p.text.split('\n');
  if (lines.some((l) => l.endsWith(' '))) return 'code has trailing spaces';
  if (!lines[0] || !lines[lines.length - 1]) return 'code starts or ends with an empty line';
  if (lines.length > SNIPPET_MAX_LINES) return `code has more than ${SNIPPET_MAX_LINES} lines`;
  return null;
}

/** The first problem with a passage, or null if it is fine. */
export function validatePassage(p: { text: string }): string | null {
  if (!ASCII.test(p.text)) return 'text must be printable ASCII';
  if (p.text.includes('  ')) return 'text has double spaces';
  if (p.text !== p.text.trim()) return 'text has leading/trailing spaces';
  if (p.text.length < PASSAGE_MIN_CHARS || p.text.length > PASSAGE_MAX_CHARS) {
    return `text length must be ${PASSAGE_MIN_CHARS}–${PASSAGE_MAX_CHARS}`;
  }
  return null;
}

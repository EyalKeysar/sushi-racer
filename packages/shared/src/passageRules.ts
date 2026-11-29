import { PASSAGE_MAX_CHARS, PASSAGE_MIN_CHARS } from './constants';

/** The rules every prose passage follows, for the seed files and the studio. */

const ASCII = /^[\x20-\x7E]+$/;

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

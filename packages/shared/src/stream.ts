import { mulberry32 } from './rng';

const SENTENCE_MIN_CHARS = 20;
const SENTENCE_MAX_CHARS = 200;
/** spreads the chunk indexes of one seed far apart */
const INDEX_STRIDE = 7919;

/** Sentences of a usable length, cut after `.`, `!` or `?` followed by a space. */
export function splitSentences(passages: string[]): string[] {
  return passages
    .flatMap((p) => p.split(/(?<=[.!?]) /))
    .map((s) => s.trim())
    .filter((s) => s.length >= SENTENCE_MIN_CHARS && s.length <= SENTENCE_MAX_CHARS);
}

/**
 * Chunk number `index` of an endless text: shuffled sentences, at least `minChars` long, ending
 * with one space. The same inputs always give the same chunk.
 */
export function buildChunk(
  sentences: readonly string[],
  seed: number,
  index: number,
  minChars: number,
): string {
  if (sentences.length === 0) throw new Error('No sentences to build a chunk from');
  const rng = mulberry32((seed + index * INDEX_STRIDE) >>> 0);
  const deck = [...sentences];
  for (let i = deck.length - 1; i > 0; i--) {
    const j = rng.int(0, i + 1);
    [deck[i], deck[j]] = [deck[j] as string, deck[i] as string];
  }
  let chunk = '';
  // goes round the deck again if there are too few sentences
  for (let i = 0; chunk === '' || chunk.length < minChars; i++) {
    chunk += `${deck[i % deck.length]} `;
  }
  return chunk;
}

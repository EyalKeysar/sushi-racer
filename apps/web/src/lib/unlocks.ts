/** News of achievements, from wherever it arrives to the toasts. */

const EVENT = 'sr:unlocked';

export function announceUnlocks(ids: unknown) {
  if (!Array.isArray(ids)) return;
  const known = ids.filter((id): id is string => typeof id === 'string');
  if (known.length > 0) window.dispatchEvent(new CustomEvent(EVENT, { detail: known }));
}

/** Calls `show` for every announcement; returns the way to stop. */
export function onUnlocks(show: (ids: string[]) => void): () => void {
  const listener = (e: Event) => show((e as CustomEvent<string[]>).detail);
  window.addEventListener(EVENT, listener);
  return () => window.removeEventListener(EVENT, listener);
}

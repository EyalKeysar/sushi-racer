/** DESIGN §8 – touch-only devices watch races; a hardware keyboard turns that off. */

const KEY = 'sr.hasKeyboard';
const listeners = new Set<() => void>();

export function isSpectatorDevice(): boolean {
  if (sessionStorage.getItem(KEY) === '1') return false;
  if (typeof matchMedia !== 'function') return false;
  return matchMedia('(pointer: coarse)').matches && !matchMedia('(pointer: fine)').matches;
}

/** On-screen keyboards only appear over text fields, so keys typed there prove nothing. */
function isTextField(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
  );
}

function onKeydown(e: KeyboardEvent) {
  if (e.key.length !== 1 || isTextField(e.target) || !isSpectatorDevice()) return;
  sessionStorage.setItem(KEY, '1');
  for (const notify of listeners) notify();
}

/**
 * For useSyncExternalStore; the keydown listener lives as long as someone is subscribed.
 * It ignores `keysTaken()` on purpose: any key still proves there is a physical keyboard.
 */
export function subscribeSpectator(notify: () => void): () => void {
  if (listeners.size === 0) window.addEventListener('keydown', onKeydown);
  listeners.add(notify);
  return () => {
    listeners.delete(notify);
    if (listeners.size === 0) window.removeEventListener('keydown', onKeydown);
  };
}

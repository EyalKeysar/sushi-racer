import { afterEach, describe, expect, it, vi } from 'vitest';
import { isSpectatorDevice, subscribeSpectator } from './device';

function stubPointers(coarse: boolean, fine: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query === '(pointer: coarse)' ? coarse : fine,
  }));
}

const press = (key: string, target: EventTarget = window) =>
  target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));

describe('spectator devices', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    sessionStorage.clear();
    document.body.innerHTML = '';
  });

  it.each([
    [true, false, true], // phone
    [false, true, false], // desktop
    [true, true, false], // touch laptop
  ])('coarse=%s fine=%s → %s', (coarse, fine, expected) => {
    stubPointers(coarse, fine);
    expect(isSpectatorDevice()).toBe(expected);
  });

  it('is switched off for the session by a physical key press', () => {
    stubPointers(true, false);
    const notify = vi.fn();
    const unsubscribe = subscribeSpectator(notify);
    press('Shift'); // not a character
    const input = document.body.appendChild(document.createElement('input'));
    press('a', input); // on-screen keyboard in a text field
    expect(isSpectatorDevice()).toBe(true);
    expect(notify).not.toHaveBeenCalled();
    press('a', document.body);
    expect(isSpectatorDevice()).toBe(false);
    expect(notify).toHaveBeenCalledOnce();
    unsubscribe();
  });
});

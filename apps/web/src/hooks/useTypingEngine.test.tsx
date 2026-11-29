import { act, renderHook } from '@testing-library/react';
import { StrictMode } from 'react';
import { describe, expect, it } from 'vitest';
import { useTypingEngine } from './useTypingEngine';

function setup(initial: string) {
  const hook = renderHook(({ text }) => useTypingEngine(text, { locked: false, perfGo: 0 }), {
    initialProps: { text: initial },
    wrapper: StrictMode,
  });
  const type = (chars: string) =>
    act(() => {
      for (const char of chars) hook.result.current.dispatch({ type: 'insert', char });
    });
  return { hook, type, engine: () => hook.result.current };
}

describe('useTypingEngine', () => {
  it('keeps progress when text is appended, also across renders', () => {
    const { hook, type, engine } = setup('ab ');
    type('ab ');
    expect(engine().state.finished).toBe(true);
    expect(engine().finishedAtMs).not.toBeNull();

    act(() => engine().append('cd '));
    expect(engine().state).toMatchObject({ text: 'ab cd ', committed: 3, finished: false });
    expect(engine().finishedAtMs).toBeNull();
    hook.rerender({ text: 'ab ' }); // the argument did not change
    expect(engine().state.text).toBe('ab cd ');
    type('cd');
    expect(engine().progressChars).toBe(5);
  });

  it('still resets when the text argument changes', () => {
    const { hook, type, engine } = setup('ab ');
    type('ab');
    act(() => engine().append('cd '));
    hook.rerender({ text: 'xy ' });
    expect(engine().state).toMatchObject({ text: 'xy ', committed: 0, input: '' });
    expect(engine().recording.reachedAt).toEqual([]);
    hook.rerender({ text: 'ab ' }); // back to an earlier text
    expect(engine().state).toMatchObject({ text: 'ab ', committed: 0 });
  });

  it('does not undo a reset that already moved to the new text', () => {
    const { hook, engine } = setup('ab cd');
    act(() => engine().reset('ef gh', { ...engine().state, text: 'ef gh', committed: 3 }));
    hook.rerender({ text: 'ef gh' });
    expect(engine().state.committed).toBe(3);
  });
});

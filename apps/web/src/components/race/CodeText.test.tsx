import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useTypingEngine } from '../../hooks/useTypingEngine';
import { keyFor, KEY_ROWS, keyStats, newRecording, typedOnly } from '../../lib/typingAnalysis';
import { CodeText } from './CodeText';
import { TypingPanel } from './TypingPanel';

const CODE = 'if x:\n    go()';

const cls = (c: HTMLElement, i: number) => c.querySelector(`[data-i="${i}"]`)!.className;
const shown = (c: HTMLElement, i: number) => c.querySelector(`[data-i="${i}"]`)!.textContent;

describe('CodeText', () => {
  it('numbers lines, marks the current one and shows ⏎ still to be typed', () => {
    const { container, rerender } = render(<CodeText text={CODE} committed={0} input="" />);
    expect(screen.getByTestId('line-1')).toHaveAttribute('data-current', 'true');
    expect(screen.getByTestId('line-1')).toHaveTextContent('1if x:⏎');
    expect(screen.getByTestId('line-2')).toHaveTextContent('go()');
    expect(shown(container, 5)).toBe('⏎');
    rerender(<CodeText text={CODE} committed={10} input="" />);
    expect(shown(container, 5)).toBe('');
    expect(screen.getByTestId('line-2')).toHaveAttribute('data-current', 'true');
    expect(cls(container, 7)).toContain('text-correct'); // filled-in indentation
    expect(screen.getByLabelText('Passage to type').textContent).toBe(CODE);
  });

  it('colours mistakes and hides words under fog', () => {
    const { container, rerender } = render(
      <CodeText text={CODE} committed={3} input="x:q" fog={{ level: 'FOG', msSinceGo: 1 }} />,
    );
    expect(cls(container, 3)).toContain('text-correct');
    expect(cls(container, 5)).toContain('text-error');
    expect(shown(container, 5)).toBe('⏎');
    expect(cls(container, 10)).toContain('text-transparent'); // the next word
    expect(screen.getByText('Next word: x:, then Enter')).toBeInTheDocument();
    rerender(<CodeText text={CODE} committed={CODE.length} input="" finished />);
    expect(container.querySelector('.text-transparent')).toBeNull();
  });
});

describe('typing code', () => {
  function Panel() {
    const engine = useTypingEngine(CODE, { locked: false, perfGo: performance.now() });
    return <TypingPanel engine={engine} locked={false} elapsedMs={60_000} kind="code" />;
  }

  it('commits a line with Enter and fills in the indentation', async () => {
    render(<Panel />);
    const input = screen.getByRole('textbox', { name: 'Type the passage here' });
    await userEvent.type(input, 'if x:');
    await userEvent.keyboard('{Enter}');
    expect(input).toHaveValue('');
    expect(screen.getByTestId('line-2')).toHaveAttribute('data-current', 'true');
    // 5 characters and a newline typed in a minute; the 4 spaces do not count
    expect(screen.getByText(/^1 WPM/)).toBeInTheDocument();
    await userEvent.keyboard('{Enter}');
    expect(input).toHaveValue('⏎');
  });

  it('keeps pasted newlines', () => {
    render(<Panel />);
    const input = screen.getByRole('textbox', { name: 'Type the passage here' });
    const paste = { inputType: 'insertText', data: 'if x:\r\ng', cancelable: true, bubbles: true };
    act(() => void input.dispatchEvent(new InputEvent('beforeinput', paste)));
    expect(input).toHaveValue('g');
  });

  it('starts past opening indentation', () => {
    const hook = renderHook(() => useTypingEngine('  a = 1', { locked: false, perfGo: 0 }));
    expect(hook.result.current.state.committed).toBe(2);
  });
});

describe('the keyboard report on code', () => {
  it('maps every printable ASCII character to a key on the keyboard', () => {
    const keys = new Set(KEY_ROWS.flat());
    for (let code = 32; code <= 126; code++) {
      const char = String.fromCharCode(code);
      expect(keys, char).toContain(keyFor(char));
    }
  });

  it('ignores indentation in speeds', () => {
    const rec = newRecording();
    rec.reachedAt.push(100, 200, 300, 400, 500, 600, 600, 600, 600, 600, 900);
    expect(typedOnly(CODE, rec).reachedAt).toEqual([100, 200, 300, 400, 500, 600, 900]);
    const space = keyStats(CODE, rec).get('space')!;
    expect(space.avgMs).toBe(100); // only the space between "if" and "x"
  });
});

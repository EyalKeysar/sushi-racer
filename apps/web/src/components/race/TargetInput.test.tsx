import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { useTargetTyping, type TargetTypingOptions } from '../../hooks/useTargetTyping';
import { TargetInput } from './TargetInput';

function Harness(props: TargetTypingOptions) {
  const typing = useTargetTyping(props);
  return (
    <>
      <button
        onClick={() => {
          typing.dispatch({ type: 'add', target: { id: '1', word: 'rice' } });
          typing.dispatch({ type: 'add', target: { id: '2', word: 'ox' } });
        }}
      >
        add
      </button>
      <TargetInput onAction={typing.dispatch} locked={props.locked} />
      <output>
        {typing.state.lockedId ?? 'free'} {typing.state.targets.map((t) => t.typed).join(',')}
      </output>
    </>
  );
}

const input = () => screen.getByRole('textbox', { name: 'Type a word' });

describe('target typing', () => {
  it('types at words and stays empty', async () => {
    render(<Harness />);
    await userEvent.click(screen.getByRole('button', { name: 'add' }));
    await userEvent.type(input(), 'ri');
    expect(screen.getByRole('status')).toHaveTextContent('1 2,0');
    expect(input()).toHaveValue('');
    await userEvent.keyboard('{Backspace}');
    expect(screen.getByRole('status')).toHaveTextContent('free 0,0');
    await userEvent.keyboard('r{Escape}');
    expect(screen.getByRole('status')).toHaveTextContent('free 0,0');
  });

  it('reports every completion, even several in one input event', async () => {
    const done: string[] = [];
    render(<Harness onChange={(s) => s.completedId && done.push(s.completedId)} />);
    await userEvent.click(screen.getByRole('button', { name: 'add' }));
    const paste = { inputType: 'insertText', data: 'oxrice', cancelable: true, bubbles: true };
    act(() => void input().dispatchEvent(new InputEvent('beforeinput', paste)));
    expect(done).toEqual(['2', '1']);
  });

  it('ignores typing while locked', async () => {
    const onChange = vi.fn();
    render(<Harness locked onChange={onChange} />);
    await userEvent.click(screen.getByRole('button', { name: 'add' }));
    onChange.mockClear();
    await userEvent.type(input(), 'r');
    expect(onChange).not.toHaveBeenCalled();
    expect(input()).toHaveAttribute('readonly');
  });
});

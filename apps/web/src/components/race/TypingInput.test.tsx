import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useTypingEngine } from '../../hooks/useTypingEngine';
import { TypingPanel } from './TypingPanel';

const TEXT = 'Fresh salmon rides the belt to the counter.';

function Harness({ locked = false }: { locked?: boolean }) {
  const engine = useTypingEngine(TEXT, { locked, perfGo: 0 });
  return (
    <>
      <TypingPanel engine={engine} locked={locked} elapsedMs={5000} />
      <output data-testid="committed">{engine.state.committed}</output>
      <output data-testid="progress">{engine.progressChars}</output>
      <output data-testid="finished">{String(engine.state.finished)}</output>
    </>
  );
}

describe('TypingInput + engine', () => {
  it('typing "Fresh " commits the first word and marks 6 chars correct', async () => {
    const { container } = render(<Harness />);
    const input = screen.getByRole('textbox', { name: 'Type the passage here' });
    await userEvent.type(input, 'Fresh ');
    expect(screen.getByTestId('committed')).toHaveTextContent('6');
    expect(input).toHaveValue('');
    expect(container.querySelectorAll('.text-correct')).toHaveLength(6);
  });

  it('a wrong char shows the error state and blocks progress', async () => {
    const { container } = render(<Harness />);
    const input = screen.getByRole('textbox', { name: 'Type the passage here' });
    await userEvent.type(input, 'Fx');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(container.querySelectorAll('.text-error').length).toBeGreaterThan(0);
    expect(screen.getByTestId('progress')).toHaveTextContent('1');
    await userEvent.type(input, '{Backspace}resh');
    expect(input).not.toHaveAttribute('aria-invalid');
    expect(screen.getByTestId('progress')).toHaveTextContent('5');
  });

  it('pasting types each character', async () => {
    render(<Harness />);
    const input = screen.getByRole('textbox', { name: 'Type the passage here' });
    await userEvent.click(input);
    await userEvent.paste('Fre');
    expect(input).toHaveValue('Fre');
    expect(screen.getByTestId('progress')).toHaveTextContent('3');
  });

  it('ctrl+backspace clears the word', async () => {
    render(<Harness />);
    const input = screen.getByRole('textbox', { name: 'Type the passage here' });
    await userEvent.type(input, 'Fre{Control>}{Backspace}{/Control}');
    expect(input).toHaveValue('');
  });

  it('ignores typing while locked', async () => {
    render(<Harness locked />);
    const input = screen.getByRole('textbox', { name: 'Type the passage here' });
    await userEvent.type(input, 'Fre');
    expect(input).toHaveValue('');
  });

  it('finishes the passage', async () => {
    render(<Harness />);
    await userEvent.type(screen.getByRole('textbox', { name: 'Type the passage here' }), TEXT);
    expect(screen.getByTestId('finished')).toHaveTextContent('true');
  });
});

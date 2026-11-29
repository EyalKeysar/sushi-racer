import { useEffect } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { useSoloRun } from '../../hooks/useSoloRun';
import { SoloStage } from './SoloStage';

function Harness() {
  const run = useSoloRun({ countdownMs: 400 });
  const { start } = run;
  useEffect(() => start('ab'), [start]);
  return (
    <SoloStage
      run={run}
      racer={{ displayName: 'Mika', sushi: 'tamago' }}
      placeholder="Get set"
      finishedSlot={<p>All typed</p>}
      between={<p>Between the cards: {run.phase}</p>}
    />
  );
}

describe('SoloStage', () => {
  it('shows the belt, counts down, focuses the input at GO and swaps in the finished slot', async () => {
    render(<Harness />);
    const input = screen.getByRole('textbox', { name: 'Type the passage here' });
    expect(screen.getByRole('status')).toHaveTextContent('Race starts in 1');
    expect(screen.getByText('Mika')).toBeInTheDocument();
    expect(input).toHaveAttribute('placeholder', 'Get set');
    expect(input).toHaveAttribute('readonly');
    expect(input).not.toHaveFocus();

    await vi.waitFor(() => expect(input).not.toHaveAttribute('readonly'), { timeout: 2000 });
    // focus follows in an effect, a moment after the unlock
    await vi.waitFor(() => expect(input).toHaveFocus());
    expect(screen.getByText('Between the cards: racing')).toBeInTheDocument();

    await userEvent.type(input, 'ab');
    expect(await screen.findByText('All typed')).toBeInTheDocument();
    expect(screen.getByText('Between the cards: finished')).toBeInTheDocument();
  });
});

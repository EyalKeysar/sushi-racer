import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useTypingEngine } from '../../hooks/useTypingEngine';
import { TypingPanel } from './TypingPanel';
import { KeyboardHeatmap, SpeedHeatmap } from './TypingReport';
import { newRecording, recordAttempt } from '../../lib/typingAnalysis';

describe('typing report', () => {
  it('colours each word and labels it with its speed', () => {
    const rec = newRecording();
    rec.reachedAt = [100, 200, 300, 900, 1500]; // "ab" fast, "cd" slow
    render(<SpeedHeatmap text="ab cd" recording={rec} />);
    const words = screen.getAllByTestId('heat-word');
    expect(words.map((w) => w.textContent)).toEqual(['ab', 'cd']);
    expect(words[0]).toHaveAttribute('title', '120 WPM');
    expect(words[1]).toHaveAttribute('title', '20 WPM');
    expect(words[0]!.style.color).not.toBe(words[1]!.style.color);
  });

  it('shows per-key error percentages', () => {
    const rec = newRecording();
    rec.reachedAt = [100, 200, 300];
    recordAttempt(rec, 'a', false);
    recordAttempt(rec, 'a', true);
    recordAttempt(rec, 'b', true);
    recordAttempt(rec, 'c', true);
    render(<KeyboardHeatmap text="abc" recording={rec} />);
    expect(screen.getByTestId('key-a')).toHaveTextContent('50%');
    expect(screen.getByTestId('key-b')).toHaveTextContent('0%');
    expect(screen.getByTestId('key-z')).toHaveAccessibleName('Z: not used');
  });

  it('replaces the green finished text with the report after a real typing run', async () => {
    function Harness() {
      const engine = useTypingEngine('ab cd', { locked: false, perfGo: 0 });
      return <TypingPanel engine={engine} locked={false} elapsedMs={1000} />;
    }
    render(<Harness />);
    await userEvent.type(
      screen.getByRole('textbox', { name: 'Type the passage here' }),
      'ax{Backspace}b cd',
    );
    expect(screen.getAllByTestId('heat-word')).toHaveLength(2);
    expect(screen.getByTestId('key-b')).toHaveTextContent('50%'); // pressed x when b was expected
    expect(screen.getByText('Your keys')).toBeInTheDocument();
    const graph = screen.getByRole('img', { name: /^Speed over time\. Average \d+ WPM/ });
    expect(graph).toHaveAttribute('tabindex', '0');
    expect(screen.getByTestId('average-line')).toBeInTheDocument();
    graph.focus();
    await userEvent.keyboard('{End}');
    expect(screen.getAllByText(/^\d+:\d\d · \d+ WPM$/).length).toBeGreaterThan(0);
  });
});

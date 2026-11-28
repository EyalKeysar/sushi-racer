import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { WpmChart } from './WpmChart';

const points = [
  { wpm: 40, mode: 'PUBLIC' as const, createdAt: '2026-11-01T10:00:00.000Z' },
  { wpm: 61.4, mode: 'PRACTICE' as const, createdAt: '2026-11-02T10:00:00.000Z' },
  { wpm: 55, mode: 'PRIVATE' as const, createdAt: '2026-11-03T10:00:00.000Z' },
];

describe('WpmChart', () => {
  it('draws filled dots for races and hollow dots for practice', () => {
    render(<WpmChart points={points} />);
    const dots = screen.getAllByTestId('chart-point');
    expect(dots).toHaveLength(3);
    expect(dots.map((d) => d.hasAttribute('data-hollow'))).toEqual([false, true, false]);
    expect(dots[0]).toHaveAttribute('fill', 'var(--sr-primary)');
    expect(dots[1]).toHaveAttribute('stroke-width', '2');
  });

  it('scales the axis to the next 20 and labels focusable points', () => {
    const { container } = render(<WpmChart points={points} />);
    const ticks = [...container.querySelectorAll('text')].map((t) => t.textContent);
    expect(ticks).toEqual(['0', '20', '40', '60', '80']);
    const dot = screen.getByRole('img', { name: /^61 WPM · .* · Practice$/ });
    expect(dot).toHaveAttribute('tabindex', '0');
    fireEvent.focus(dot);
    expect(screen.getByText(/^61 WPM · .* · Practice$/)).toBeInTheDocument();
  });

  it('keeps the axis readable for very high speeds', () => {
    const { container } = render(
      <WpmChart points={[{ wpm: 952, mode: 'PUBLIC', createdAt: points[0]!.createdAt }]} />,
    );
    const ticks = [...container.querySelectorAll('text')].map((t) => Number(t.textContent));
    expect(ticks.length).toBeLessThanOrEqual(13);
    expect(ticks.at(-1)).toBeGreaterThanOrEqual(952);
  });

  it('has an empty state', () => {
    render(<WpmChart points={[]} />);
    expect(screen.getByText('No races yet.')).toBeInTheDocument();
  });
});

import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { CountdownOverlay } from './CountdownOverlay';

describe('CountdownOverlay', () => {
  it('shows the remaining seconds and announces them', () => {
    render(<CountdownOverlay msLeft={2500} />);
    expect(screen.getByText('3')).toBeInTheDocument();
    const live = screen.getByRole('status');
    expect(live).toHaveAttribute('aria-live', 'assertive');
    expect(live).toHaveTextContent('Race starts in 3');
  });

  it('shows Go! at zero', () => {
    render(<CountdownOverlay msLeft={0} />);
    expect(screen.getAllByText('Go!').length).toBeGreaterThan(0);
  });
});

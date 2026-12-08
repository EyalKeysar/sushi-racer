import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LoadState } from './LoadState';

describe('LoadState', () => {
  it('announces loading with a default or given label', () => {
    const { rerender } = render(<LoadState state="loading" />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading…');
    rerender(<LoadState state="loading" label="Loading profile…" />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading profile…');
  });

  it('shows the empty line with decorative sushi and an optional action', () => {
    render(
      <LoadState state="empty" action={<button type="button">Race now</button>}>
        Nothing here yet.
      </LoadState>,
    );
    expect(screen.getByText('Nothing here yet.')).toBeInTheDocument();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Race now' })).toBeInTheDocument();
  });

  it('shows the error with Try again only when it can retry', async () => {
    const retry = vi.fn();
    const { rerender } = render(<LoadState state="error" message="Kitchen is offline." />);
    expect(screen.getByRole('alert')).toHaveTextContent('Kitchen is offline.');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    rerender(<LoadState state="error" message="Kitchen is offline." onRetry={retry} />);
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(retry).toHaveBeenCalledTimes(1);
  });
});

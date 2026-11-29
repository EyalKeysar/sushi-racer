import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PracticePage } from './PracticePage';
import { mockFetch, renderWithProviders } from '../test/utils';
import { MemoryRouter } from 'react-router';

const PASSAGE = {
  id: 'p1',
  text: 'ab cd',
  title: 'Test',
  author: 'Tester',
  year: 1900,
  kind: 'prose',
  language: null,
};

describe('PracticePage', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('plays a full practice race and shows results', async () => {
    vi.stubGlobal(
      'fetch',
      mockFetch({
        'GET /api/passages/random': { passage: PASSAGE },
        'POST /api/practice/results': {
          result: { place: null, wpm: 50, accuracy: 100, durationMs: 1000 },
        },
      }),
    );
    renderWithProviders(
      <MemoryRouter>
        <PracticePage countdownMs={50} />
      </MemoryRouter>,
    );

    const input = await screen.findByRole('textbox', { name: 'Type the passage here' });
    // wait for GO (input unlocks)
    await vi.waitFor(() => expect(input).not.toHaveAttribute('readonly'), { timeout: 2000 });
    await userEvent.type(input, 'ab cd');

    expect(await screen.findByRole('button', { name: 'Practice again' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Retry this text' })).toBeInTheDocument();
    expect(screen.getByText('Fresh off the belt!')).toBeInTheDocument();
    expect(screen.getByText('Test — Tester (1900)')).toBeInTheDocument();
    expect(await screen.findByText('Saved to your profile ✓')).toBeInTheDocument();
  });

  it('shows an error with retry when the passage cannot load', async () => {
    vi.stubGlobal('fetch', mockFetch({}));
    renderWithProviders(
      <MemoryRouter>
        <PracticePage countdownMs={50} />
      </MemoryRouter>,
    );
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });
});

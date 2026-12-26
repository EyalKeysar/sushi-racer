import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { MODES } from '../../modes/registry';
import { mockFetch, renderWithProviders } from '../../test/utils';
import { ModeCard } from './ModeCard';

const mode = (id: string) => MODES.find((m) => m.id === id)!;

function renderCard(id: string) {
  renderWithProviders(
    <MemoryRouter>
      <ModeCard mode={mode(id)} />
    </MemoryRouter>,
  );
}

describe('ModeCard', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('links to the mode and shows your best once it loads', async () => {
    vi.stubGlobal('fetch', mockFetch({ '/api/games/ENDLESS/mine': { count: 4, best: 161 } }));
    renderCard('endless');
    expect(screen.getByRole('link', { name: /^Endless Belt/ })).toHaveAttribute('href', '/endless');
    expect(await screen.findByText('Your best: 2:41')).toBeInTheDocument();
  });

  it('shows no best before the first game or when loading fails', async () => {
    const fetchMock = vi.fn(mockFetch({ '/api/games/DEFENSE/mine': { count: 0, best: null } }));
    vi.stubGlobal('fetch', fetchMock);
    renderCard('defense');
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(screen.queryByText(/Your best/)).toBeNull();
  });

  it('small cards hide the line on phones but keep it in the link name', () => {
    vi.stubGlobal('fetch', vi.fn());
    renderWithProviders(
      <MemoryRouter>
        <ModeCard mode={mode('raid')} small />
      </MemoryRouter>,
    );
    const { description } = mode('raid');
    expect(screen.getByRole('link')).toHaveAccessibleName(expect.stringContaining(description));
    expect(screen.getByText(description)).toHaveClass('sr-only', 'sm:not-sr-only');
  });

  it("shows the mode's own logo", () => {
    vi.stubGlobal('fetch', vi.fn());
    renderCard('raid');
    expect(document.querySelector('[data-mode-logo="raid"]')).not.toBeNull();
  });

  it('full cards always show the line', () => {
    vi.stubGlobal('fetch', vi.fn());
    renderCard('raid');
    expect(screen.getByText(mode('raid').description)).not.toHaveClass('sr-only');
  });

  it('asks nothing for games without a real score', () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    renderCard('raid');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

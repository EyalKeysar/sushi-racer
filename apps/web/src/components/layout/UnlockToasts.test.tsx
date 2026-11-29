import { act, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiPost } from '../../lib/api';
import { setSocketForTests } from '../../lib/socket';
import { createFakeSocket } from '../../test/fakeSocket';
import { mockFetch, renderWithProviders } from '../../test/utils';
import { UnlockToasts } from './UnlockToasts';

describe('UnlockToasts', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    setSocketForTests(null);
  });

  it('announces unlocks from a saved result and from the socket', async () => {
    const fake = createFakeSocket();
    setSocketForTests(fake.socket);
    vi.stubGlobal(
      'fetch',
      mockFetch({ 'POST /api/games/results': { id: 'g', unlocked: ['pupil', 'nonsense', 7] } }),
    );
    renderWithProviders(<UnlockToasts />);
    await act(() => apiPost('/api/games/results', {}));
    expect(screen.getByText('Unlocked: Star Pupil')).toHaveAttribute('role', 'status');
    expect(screen.getAllByText(/^Unlocked:/)).toHaveLength(1);

    act(() => fake.serverEmit('achievement:unlocked', { ids: ['first-bite'] }));
    expect(screen.getByText('Unlocked: First Bite')).toBeInTheDocument();
  });
});

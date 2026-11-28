import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { AccountMenu } from './AccountMenu';
import { mockFetch, renderWithProviders, TEST_GUEST } from '../../test/utils';

describe('AccountMenu', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('shows the guest chip and saves a new sushi', async () => {
    const patch = vi.fn((body: unknown) => ({
      identity: { ...TEST_GUEST, sushi: (body as { sushi: string }).sushi },
    }));
    vi.stubGlobal('fetch', mockFetch({ 'PATCH /api/me': patch }));
    renderWithProviders(
      <MemoryRouter>
        <AccountMenu />
      </MemoryRouter>,
    );

    await userEvent.click(screen.getByRole('button', { name: /Guest Wasabi 482/ }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Choose sushi' }));
    await userEvent.click(screen.getByRole('radio', { name: 'Tamago' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(patch).toHaveBeenCalledWith({ sushi: 'tamago' });
    // the chip now shows the tamago avatar (decorative svg inside the chip button)
    await waitFor(() =>
      expect(
        screen
          .getByRole('button', { name: /Guest Wasabi 482/ })
          .querySelector('rect[fill="#F6C744"]'),
      ).not.toBeNull(),
    );
  });
});

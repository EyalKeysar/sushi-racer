import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { AppShell } from '../components/layout/AppShell';
import { mockFetch, renderRoutes } from '../test/utils';
import { RouteError } from './RouteError';

function Boom(): never {
  throw new Error('kaboom');
}

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(mockFetch({})));
  // React reports the crash on the console; that is expected here
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('RouteError', () => {
  it('replaces a crashed page and keeps the header', async () => {
    renderRoutes(
      [
        {
          element: <AppShell />,
          children: [
            { errorElement: <RouteError />, children: [{ path: '/boom', element: <Boom /> }] },
          ],
        },
      ],
      '/boom',
    );
    const heading = await screen.findByRole('heading', {
      name: 'Something went wrong in the kitchen.',
    });
    expect(heading).toHaveFocus();
    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reload' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/');
    expect(screen.getByText('kaboom')).toBeInTheDocument(); // shown in development
  });
});

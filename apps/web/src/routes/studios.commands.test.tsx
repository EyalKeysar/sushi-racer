import { cleanup, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { Identity, StudioPassage, ThemeSpec } from '@sushi/shared';
import { resetCommandLineForTests } from '../commands/commandLineStore';
import { command, WithCommands } from '../test/commands';
import { mockFetch, renderRoutes } from '../test/utils';
import { StudioPage } from './StudioPage';
import { ThemeStudioPage } from './ThemeStudioPage';

const USER: Identity = { kind: 'user', id: 'u1', displayName: 'mika', sushi: 'tamago' };

afterEach(() => {
  cleanup();
  resetCommandLineForTests();
  vi.unstubAllGlobals();
  localStorage.clear();
});

const colour = (token: string) => screen.getByLabelText(token) as HTMLInputElement;

it('edits a theme with the same readability checks as the form', async () => {
  const posts: Array<{ spec: ThemeSpec; shared: boolean }> = [];
  vi.stubGlobal(
    'fetch',
    mockFetch({
      'GET /api/themes': { mine: [], shared: [] },
      'POST /api/themes': (body: unknown) => {
        const post = body as (typeof posts)[number];
        posts.push(post);
        return {
          theme: {
            id: 'srv-1',
            spec: { ...post.spec, id: 'srv-1' },
            shared: post.shared,
            owner: 'mika',
          },
        };
      },
    }),
  );
  renderRoutes(
    [
      {
        path: '/s',
        element: (
          <WithCommands>
            <ThemeStudioPage />
          </WithCommands>
        ),
      },
    ],
    '/s',
    { identity: USER },
  );
  await command('belt neon');
  expect(screen.getByLabelText('Belt')).toHaveValue('neon');
  expect(await command('colour text red')).toMatch(/not a colour/);
  await command('colour bg #FFFFFF');
  await command('colour text ffffff');
  expect(colour('text').value).toBe('#ffffff');
  expect(
    await screen.findByText(/text is now #ffffff\. Fix before sharing: text on bg is 1\.0:1/),
  ).toBeInTheDocument();
  expect(await command('share')).toMatch(/^Fix before sharing: text on bg/);
  await command('save');
  await waitFor(() => expect(posts).toHaveLength(1));
  expect(posts[0]!.shared).toBe(false);
});

it('keeps a guest’s theme on this device', async () => {
  vi.stubGlobal('fetch', mockFetch({ 'GET /api/themes': { mine: [], shared: [] } }));
  renderRoutes(
    [
      {
        path: '/s',
        element: (
          <WithCommands>
            <ThemeStudioPage />
          </WithCommands>
        ),
      },
    ],
    '/s',
  );
  expect(await command('save')).toBe('Log in to save themes on this server.');
});

it('deletes one of your passages, after asking', async () => {
  const mine: StudioPassage[] = [
    {
      id: 'p1',
      title: 'Menu',
      author: 'Chef',
      year: 2026,
      text: 'Rice first, then fish, then a little wasabi on top.',
      difficulty: 2,
      disabled: false,
    },
  ];
  const deleted: string[] = [];
  vi.stubGlobal(
    'fetch',
    mockFetch({
      'GET /api/settings': { studioAccess: 'admins' },
      'GET /api/studio/mine': { passages: mine },
      'POST /api/studio/passages/p1/delete': () => {
        deleted.push('p1');
        return { removed: true };
      },
    }),
  );
  renderRoutes(
    [
      {
        path: '/studio',
        element: (
          <WithCommands>
            <StudioPage />
          </WithCommands>
        ),
      },
    ],
    '/studio',
    { identity: USER, isAdmin: true },
  );
  await screen.findByText(/Rice first/);
  await command('new');
  await waitFor(() =>
    expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Text' })),
  );
  await command('delete 1');
  await waitFor(() => expect(deleted).toEqual(['p1']));
  expect(await screen.findByText('Passage deleted')).toBeInTheDocument();
});

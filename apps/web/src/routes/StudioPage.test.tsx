import { cleanup, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Identity } from '@sushi/shared';
import { mockFetch, renderRoutes } from '../test/utils';
import { StudioPage } from './StudioPage';

const USER: Identity = { kind: 'user', id: 'u1', displayName: 'mika', sushi: 'tamago' };
const A = 'The first passage is long enough to publish.';
const B = 'The second passage is also long enough to publish.';

describe('StudioPage', () => {
  const posts: unknown[] = [];
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    posts.length = 0;
  });

  function open({ isAdmin = true, studioAccess = 'admins', passages = [A, B] } = {}) {
    vi.stubGlobal(
      'fetch',
      mockFetch({
        'GET /api/settings': { studioAccess },
        'GET /api/studio/mine': { passages: [] },
        'POST /api/studio/preview': {
          passages: passages.map((text) => ({ text, difficulty: 2 })),
          dropped: 1,
        },
        'POST /api/studio/publish': (body: unknown) => {
          posts.push(body);
          return { created: (body as { passages: unknown[] }).passages.length };
        },
      }),
    );
    renderRoutes([{ path: '/studio', element: <StudioPage /> }], '/studio', {
      identity: USER,
      isAdmin,
    });
  }

  async function preview() {
    await userEvent.type(await screen.findByRole('textbox', { name: 'Text' }), 'My book.');
    await userEvent.click(screen.getByRole('button', { name: 'Preview passages' }));
    return screen.findByRole('textbox', { name: 'Passage 1' });
  }

  async function details() {
    await userEvent.type(screen.getByLabelText('Title'), 'Menu');
    await userEvent.type(screen.getByLabelText('Author'), 'Chef');
    await userEvent.type(screen.getByLabelText('Year'), '2026');
  }

  it('publishes the edited text', async () => {
    open();
    expect(screen.getByText('Only import text you have the right to use.')).toBeInTheDocument();
    const first = await preview();
    expect(screen.getByText('2 passages. 1 sentence did not fit.')).toBeInTheDocument();
    await userEvent.type(first, ' Edited.');
    await details();
    await userEvent.click(screen.getByRole('button', { name: 'Publish 2 passages' }));
    expect(posts).toEqual([
      {
        title: 'Menu',
        author: 'Chef',
        year: 2026,
        passages: [{ text: `${A} Edited.` }, { text: B }],
      },
    ]);
    expect(await screen.findByText('Published 2 passages')).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: 'Passage 1' })).toBeNull();
  });

  it('merges and removes passages', async () => {
    open({ passages: [A, B, A] });
    await preview();
    await userEvent.click(screen.getByRole('button', { name: 'Merge passage 1 with next' }));
    expect(screen.getByRole('textbox', { name: 'Passage 1' })).toHaveValue(`${A} ${B}`);
    expect(screen.getByRole('button', { name: 'Merge passage 2 with next' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Remove passage 2' }));
    await details();
    await userEvent.click(screen.getByRole('button', { name: 'Publish 1 passage' }));
    expect(posts[0]).toMatchObject({ passages: [{ text: `${A} ${B}` }] });
  });

  it('blocks publishing while a passage is invalid', async () => {
    open();
    const first = await preview();
    await details();
    await userEvent.clear(first);
    await userEvent.type(first, 'short');
    expect(first).toHaveAttribute('aria-invalid', 'true');
    expect(first).toHaveAccessibleDescription('text length must be 20–450');
    expect(screen.getByRole('button', { name: 'Publish 2 passages' })).toBeDisabled();
    expect(screen.getByText(/1 passage needs fixing/)).toBeInTheDocument();
  });

  it('shows only a page of editors', async () => {
    open({ passages: Array.from({ length: 45 }, () => A) });
    await preview();
    expect(screen.getAllByRole('textbox', { name: /^Passage \d+$/ })).toHaveLength(20);
    const review = screen.getByRole('region', { name: '2. Check the passages' });
    await userEvent.click(within(review).getByRole('button', { name: 'Next' }));
    expect(screen.getByRole('textbox', { name: 'Passage 21' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Publish 45 passages' })).toBeInTheDocument();
  });

  it('opens to accounts only when the settings allow it', async () => {
    open({ isAdmin: false });
    expect(await screen.findByRole('link', { name: /home/i })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Passage studio' })).toBeNull();
    cleanup();
    open({ isAdmin: false, studioAccess: 'accounts' });
    expect(await screen.findByRole('heading', { name: 'Passage studio' })).toBeInTheDocument();
  });
});

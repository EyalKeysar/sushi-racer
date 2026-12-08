import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { AdminPassageRow, ServerSettings, ThemeDTO } from '@sushi/shared';
import { mockFetch, renderWithProviders } from '../../test/utils';
import { NoticeTab } from './NoticeTab';
import { PassagesTab } from './PassagesTab';
import { SettingsTab } from './SettingsTab';
import { ThemesTab } from './ThemesTab';

/** R35 – every admin change goes to the right endpoint with the right body. */
function serve(routes: Record<string, unknown>) {
  const posts: Array<[string, unknown]> = [];
  const wrapped: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(routes)) {
    wrapped[key] = key.startsWith('POST ')
      ? (body: unknown) => {
          posts.push([key.slice(5), body]);
          return typeof value === 'function' ? (value as (b: unknown) => unknown)(body) : value;
        }
      : value;
  }
  const fetchMock = vi.fn(mockFetch(wrapped));
  vi.stubGlobal('fetch', fetchMock);
  return { posts, fetchMock };
}

const passage = (id: string, over: Partial<AdminPassageRow> = {}): AdminPassageRow => ({
  id,
  title: `Title ${id}`,
  author: 'Thoreau',
  text: 'Fresh salmon rides the belt.',
  kind: 'prose',
  language: null,
  source: 'builtin',
  active: true,
  disabled: false,
  difficulty: 3,
  ...over,
});

afterEach(() => vi.unstubAllGlobals());

describe('NoticeTab', () => {
  it('sends a trimmed broadcast and can clear it', async () => {
    const { posts } = serve({
      'POST /api/admin/notice': { ok: true },
      'POST /api/admin/notice/clear': { ok: true },
    });
    renderWithProviders(<NoticeTab />);
    const send = screen.getByRole('button', { name: 'Send' });
    expect(send).toBeDisabled();
    await userEvent.type(screen.getByLabelText('Message'), '  Back in 5  ');
    await userEvent.clear(screen.getByLabelText('Minutes'));
    await userEvent.type(screen.getByLabelText('Minutes'), '10');
    await userEvent.click(send);
    expect(await screen.findByText('Broadcast sent')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(await screen.findByText('Broadcast cleared')).toBeInTheDocument();
    expect(posts).toEqual([
      ['/api/admin/notice', { message: 'Back in 5', minutes: 10 }],
      ['/api/admin/notice/clear', {}],
    ]);
  });

  it('will not send a broadcast that lasts too long', async () => {
    serve({});
    renderWithProviders(<NoticeTab />);
    await userEvent.type(screen.getByLabelText('Message'), 'Hi');
    await userEvent.clear(screen.getByLabelText('Minutes'));
    await userEvent.type(screen.getByLabelText('Minutes'), '0');
    expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled();
  });
});

describe('SettingsTab', () => {
  const SETTINGS: ServerSettings = {
    registrationOpen: true,
    emotesEnabled: true,
    studioAccess: 'admins',
  };

  it('saves each switch and shows what the server kept', async () => {
    const { posts } = serve({
      'GET /api/admin/settings': SETTINGS,
      'POST /api/admin/settings': (body: unknown) => ({ ...SETTINGS, ...(body as object) }),
    });
    renderWithProviders(<SettingsTab />);
    const signUps = await screen.findByRole('checkbox', { name: 'Allow sign-ups' });
    expect(signUps).toBeChecked();
    await userEvent.click(signUps);
    await vi.waitFor(() => expect(signUps).not.toBeChecked());
    await userEvent.selectOptions(screen.getByLabelText('Passage studio'), 'accounts');
    expect(posts).toEqual([
      ['/api/admin/settings', { registrationOpen: false }],
      ['/api/admin/settings', { studioAccess: 'accounts' }],
    ]);
  });

  it('shows a failed load with a retry', async () => {
    serve({});
    renderWithProviders(<SettingsTab />);
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });
});

describe('PassagesTab', () => {
  it('searches, filters and turns a passage off', async () => {
    const { posts, fetchMock } = serve({
      'GET /api/admin/passages': {
        passages: [passage('p1'), passage('p2', { disabled: true })],
        total: 2,
      },
      'POST /api/admin/passages/p1/disabled': { ok: true },
    });
    renderWithProviders(<PassagesTab />);
    const table = await screen.findByRole('table', { name: 'Passages' });
    const switches = within(table).getAllByRole('switch');
    expect(switches.map((s) => (s as HTMLInputElement).checked)).toEqual([true, false]);

    await userEvent.click(switches[0]!);
    await vi.waitFor(() =>
      expect(posts).toEqual([['/api/admin/passages/p1/disabled', { disabled: true }]]),
    );

    await userEvent.type(screen.getByLabelText('Title or author'), ' walden ');
    await userEvent.click(screen.getByRole('button', { name: 'Filter' }));
    await userEvent.selectOptions(screen.getByLabelText('Kind'), 'prose');
    const urls = fetchMock.mock.calls.map(([url]) => String(url));
    expect(urls.at(-1)).toBe('/api/admin/passages?page=1&q=walden&kind=prose');
  });

  it('says when nothing matches', async () => {
    serve({ 'GET /api/admin/passages': { passages: [], total: 0 } });
    renderWithProviders(<PassagesTab />);
    expect(await screen.findByText('No passages found.')).toBeInTheDocument();
  });
});

describe('ThemesTab', () => {
  const theme = { id: 't1', owner: 'mika', spec: { name: 'Sunset' } } as unknown as ThemeDTO;

  it('deletes a shared theme only after confirming', async () => {
    const { posts } = serve({
      'GET /api/themes': { shared: [theme], mine: [] },
      'POST /api/themes/t1/delete': { ok: true },
    });
    renderWithProviders(<ThemesTab />);
    await userEvent.click(await screen.findByRole('button', { name: 'Delete Sunset by mika' }));
    const dialog = screen.getByRole('dialog', { name: 'Delete Sunset?' });
    expect(posts).toEqual([]);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete theme' }));
    expect(await screen.findByText('Theme deleted')).toBeInTheDocument();
    expect(posts).toEqual([['/api/themes/t1/delete', {}]]);
  });

  it('says when no theme is shared', async () => {
    serve({ 'GET /api/themes': { shared: [], mine: [] } });
    renderWithProviders(<ThemesTab />);
    expect(await screen.findByText('No shared themes.')).toBeInTheDocument();
  });
});

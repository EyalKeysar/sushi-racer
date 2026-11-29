import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Identity, ThemeDTO, ThemeSpec } from '@sushi/shared';
import { Header } from '../components/layout/Header';
import { mockFetch, renderRoutes } from '../test/utils';
import { applyTheme } from '../themes/applyTheme';
import { CLASSIC_THEMES } from '../themes/classic';
import { WORLDS } from '../themes/worlds';
import { ThemeStudioPage } from './ThemeStudioPage';

const USER: Identity = { kind: 'user', id: 'u1', displayName: 'maki', sushi: 'tuna-maki' };
const mine = (spec: ThemeSpec, shared = false): ThemeDTO => ({
  id: spec.id,
  spec,
  shared,
  owner: 'maki',
});

describe('theme studio', () => {
  const root = document.documentElement;
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    applyTheme(null);
    root.classList.remove('dark');
    localStorage.clear();
  });

  const open = (identity?: Identity) =>
    renderRoutes(
      [
        {
          path: '/themes/studio',
          element: (
            <>
              <Header account={<span />} />
              <ThemeStudioPage />
            </>
          ),
        },
      ],
      '/themes/studio',
      { identity },
    );

  const hex = (token: string) => screen.getByRole('textbox', { name: token }) as HTMLInputElement;
  const file = (value: unknown, name = 'x.theme.json') =>
    new File([typeof value === 'string' ? value : JSON.stringify(value)], name, {
      type: 'application/json',
    });
  const importFile = (f: File) => userEvent.upload(screen.getByLabelText('Theme file'), f);

  it('edits a copy in the preview only, until it is used', async () => {
    vi.stubGlobal('fetch', mockFetch({}));
    open();
    await userEvent.selectOptions(screen.getByLabelText('Start from'), 'deep-sea');
    expect(screen.getByLabelText('Name')).toHaveValue('My Deep Sea');
    fireEvent.change(hex('bg'), { target: { value: '#12' } });
    fireEvent.change(hex('bg'), { target: { value: '#123456' } });
    await userEvent.selectOptions(screen.getByLabelText('Belt'), 'pixel');
    const preview = screen.getByTestId('theme-preview');
    expect(preview.style.getPropertyValue('--sr-bg')).toBe('#123456');
    expect(preview.dataset.belt).toBe('pixel');
    expect(root.getAttribute('style')).toBeNull();

    await userEvent.click(screen.getByRole('button', { name: 'Use this theme' }));
    expect(root.style.getPropertyValue('--sr-bg')).toBe('#123456');
    expect(root.dataset.belt).toBe('pixel');
    const stored = JSON.parse(localStorage.getItem('sr.customTheme')!) as ThemeSpec;
    expect(stored.id).toBe(localStorage.getItem('sr.world'));
    expect(screen.getByRole('combobox', { name: 'World' })).toHaveValue(stored.id);
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull(); // a guest
  });

  it('applies a stored theme before anything loads', () => {
    const spec = { ...WORLDS[0]!, id: 'custom-abc', name: 'Kept' };
    localStorage.setItem('sr.customTheme', JSON.stringify(spec));
    localStorage.setItem('sr.world', 'custom-abc');
    vi.stubGlobal('fetch', () => new Promise(() => {}));
    open();
    expect(root.style.getPropertyValue('--sr-bg')).toBe(spec.colors.bg);
    expect(screen.getByRole('combobox', { name: 'World' })).toHaveValue('custom-abc');
  });

  it('ignores a stored theme that was tampered with', () => {
    const spec = { ...WORLDS[0]!, id: 'custom-abc' };
    localStorage.setItem(
      'sr.customTheme',
      JSON.stringify({ ...spec, colors: { ...spec.colors, bg: 'url(http://x.test/a)' } }),
    );
    localStorage.setItem('sr.world', 'custom-abc');
    vi.stubGlobal('fetch', mockFetch({}));
    open();
    expect(root.getAttribute('style')).toBeNull();
  });

  it('imports a good file and refuses bad ones', async () => {
    vi.stubGlobal('fetch', mockFetch({}));
    open();
    const good = { ...WORLDS[1]!, id: 'whatever', name: 'From a friend' };
    await importFile(file(good));
    expect(await screen.findByText('Imported “From a friend”.')).toBeInTheDocument();
    expect(hex('bg').value).toBe(good.colors.bg);

    for (const bad of [
      'not json',
      { ...good, name: '<img src=x>' },
      { ...good, extra: true },
      { ...good, colors: { ...good.colors, bg: 'url(x)' } },
      'x'.repeat(20_000),
    ]) {
      await importFile(file(bad));
      await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Not imported:'));
      expect(screen.getByLabelText('Name')).toHaveValue('From a friend');
    }
  });

  it('exports what it imports', async () => {
    vi.stubGlobal('fetch', mockFetch({}));
    let exported: Blob | undefined;
    let filename = '';
    vi.stubGlobal(
      'URL',
      Object.assign(URL, {
        createObjectURL: (blob: Blob) => {
          exported = blob;
          return 'blob:x';
        },
        revokeObjectURL: () => {},
      }),
    );
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      filename = this.download;
    });
    open();
    await userEvent.selectOptions(screen.getByLabelText('Start from'), 'classic-light');
    await userEvent.click(screen.getByRole('button', { name: 'Export' }));
    expect(filename).toBe('my-classic-light.theme.json');
    const text = await exported!.text();
    await userEvent.selectOptions(screen.getByLabelText('Start from'), 'neon-tokyo');
    await importFile(file(text));
    await waitFor(() => expect(hex('bg').value).toBe(CLASSIC_THEMES[0]!.colors.bg));
    expect(screen.getByLabelText('Name')).toHaveValue('My Classic light');
    vi.restoreAllMocks();
  });

  it('saves and shares for an account, but not unreadable colours', async () => {
    const posts: Array<{ id?: string; spec: ThemeSpec; shared: boolean }> = [];
    let stored: ThemeDTO[] = [];
    vi.stubGlobal(
      'fetch',
      mockFetch({
        'GET /api/themes': () => ({ mine: stored, shared: stored.filter((t) => t.shared) }),
        'POST /api/themes': (body: unknown) => {
          const post = body as (typeof posts)[number];
          posts.push(post);
          const theme = mine({ ...post.spec, id: 'srv-1' }, post.shared);
          stored = [theme];
          return { theme };
        },
      }),
    );
    open(USER);
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Saved.')).toBeInTheDocument();
    expect(posts[0]!.id).toBeUndefined();
    const list = await screen.findByRole('list', { name: 'Your themes' });
    expect(within(list).getByText('private')).toBeInTheDocument();

    fireEvent.change(hex('text'), { target: { value: hex('bg').value } });
    expect(screen.getByRole('button', { name: 'Share on this server' })).toBeDisabled();
    expect(screen.getByRole('list', { name: 'Contrast problems' })).toHaveTextContent(
      'text on bg is 1.0:1',
    );
    // the list reloads after a save, so it is looked up again
    await userEvent.click(await screen.findByRole('button', { name: /^Edit / }));
    await userEvent.click(screen.getByRole('button', { name: 'Share on this server' }));
    expect(await screen.findByText('Saved and shared.')).toBeInTheDocument();
    expect(posts[1]).toMatchObject({ id: 'srv-1', shared: true });
    expect(await screen.findByRole('button', { name: 'Stop sharing' })).toBeInTheDocument();
  });

  it('drops a shared theme in use once it is gone from the server', async () => {
    const spec = { ...WORLDS[0]!, id: 'srv-gone' };
    localStorage.setItem('sr.customTheme', JSON.stringify(spec));
    localStorage.setItem('sr.world', 'srv-gone');
    vi.stubGlobal('fetch', mockFetch({ 'GET /api/themes': { mine: [], shared: [] } }));
    open();
    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: 'World' })).toHaveValue('classic'),
    );
    expect(root.getAttribute('style')).toBeNull();
  });
});

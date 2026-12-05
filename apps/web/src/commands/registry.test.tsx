import { act, render } from '@testing-library/react';
import { useState } from 'react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { Providers } from '../test/utils';
import { CommandsProvider, useCommandsApi } from './CommandsContext';
import { mergeCommands, runLine } from './registry';
import { CTX, LEADERBOARD, PLAY } from './testCommands';
import type { Command } from './types';
import { useCommands } from './useCommands';

const command = (id: string, over: Partial<Command> = {}): Command => ({
  id,
  words: [id],
  summary: id,
  group: 'page',
  run: () => ({ message: `${id} ran` }),
  ...over,
});

describe('mergeCommands', () => {
  it('lets the newest list win a clash of names', () => {
    const globalNew = command('new', { summary: 'global' });
    const pageNew = command('new2', { words: ['new', 'fresh'], summary: 'page' });
    const merged = mergeCommands([[globalNew, PLAY], [pageNew]]);
    expect(merged.map((c) => c.summary)).toEqual(['page', 'Start a game mode']);
  });
});

describe('runLine', () => {
  it('runs, explains, and asks first when it must', async () => {
    const del = command('delete', {
      args: [{ name: 'name', kind: 'text' }],
      confirm: (args) => `Delete ${String(args.name)}? Type y to confirm.`,
      run: (args) => ({ message: `Deleted ${String(args.name)}.` }),
    });
    const signedInOnly = command('me', { available: (c) => c.signedIn || 'Sign in first.' });
    const hidden = command('secret', { available: () => false });
    const broken = command('broken', {
      run: () => {
        throw new Error('The server said no.');
      },
    });
    const list = [del, signedInOnly, hidden, broken, LEADERBOARD];

    const ran = await runLine('leaderboard', list, CTX);
    expect(ran).toMatchObject({ kind: 'done', command: LEADERBOARD });
    expect(ran).not.toHaveProperty('error');
    expect(await runLine('me', list, CTX)).toMatchObject({ error: 'Sign in first.' });
    expect(await runLine('secret', list, CTX)).toMatchObject({
      error: 'secret does not work on this page.',
    });
    expect(await runLine('broken', list, CTX)).toMatchObject({ error: 'The server said no.' });
    expect(await runLine('nope', list, CTX)).toMatchObject({ error: /^Unknown command/ });

    const asked = await runLine('delete sushi_fan', list, CTX);
    expect(asked).toMatchObject({
      kind: 'confirm',
      question: 'Delete sushi_fan? Type y to confirm.',
    });
    if (asked.kind !== 'confirm') throw new Error('expected a question');
    expect(await asked.go()).toMatchObject({ message: 'Deleted sushi_fan.' });
  });
});

describe('CommandsProvider and useCommands', () => {
  function setup(global: Command[] = [PLAY]) {
    let api!: ReturnType<typeof useCommandsApi>;
    const Spy = () => {
      api = useCommandsApi();
      return null;
    };
    const Page = ({ label }: { label: string }) => {
      const [count, setCount] = useState(0);
      useCommands([
        command('again', { run: () => ({ message: `${label} ${count}` }) }),
        command('bump', { run: () => setCount((n) => n + 1) }),
      ]);
      return null;
    };
    const Shell = ({ page }: { page: string | null }) => (
      <Providers>
        <MemoryRouter>
          <CommandsProvider global={global}>
            <Spy />
            {page && <Page key={page} label={page} />}
          </CommandsProvider>
        </MemoryRouter>
      </Providers>
    );
    const view = render(<Shell page="results" />);
    return {
      api: () => api,
      rerender: (page: string | null) => view.rerender(<Shell page={page} />),
    };
  }

  it('adds a page’s commands while it is open, always with its latest state', async () => {
    const { api, rerender } = setup();
    const ids = () =>
      api()
        .commands()
        .map((c) => c.id);
    expect(ids()).toEqual(['again', 'bump', 'play']);
    expect(await api().run('again')).toMatchObject({ message: 'results 0' });
    await act(async () => void (await api().run('bump')));
    expect(await api().run('again')).toMatchObject({ message: 'results 1' });
    rerender(null);
    expect(ids()).toEqual(['play']);
    expect(await api().run('again')).toMatchObject({ error: /^Unknown command/ });
  });

  it('hides commands that do not work here and ranks recent ones first', () => {
    const admin = command('kick', { available: (c) => c.admin });
    const { api } = setup([PLAY, LEADERBOARD, admin]);
    expect(
      api()
        .commands()
        .map((c) => c.id),
    ).not.toContain('kick');
    expect(
      api()
        .complete('')
        .map((s) => s.label),
    ).toEqual(['again', 'bump', 'leaderboard', 'play']);
    api().used(PLAY);
    expect(api().complete('')[0]?.label).toBe('play');
  });

  it('does nothing for a page rendered without the provider', () => {
    const Lone = () => {
      useCommands([command('x')]);
      return null;
    };
    expect(() => render(<Lone />)).not.toThrow();
    vi.restoreAllMocks();
  });
});

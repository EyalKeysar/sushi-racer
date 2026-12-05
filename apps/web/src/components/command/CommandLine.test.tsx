import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { resetCommandLineForTests, useCommandLineNote } from '../../commands/commandLineStore';
import { useCommands } from '../../commands/useCommands';
import { keysTaken, resetKeysForTests } from '../../lib/keyboard';
import { DailyPage } from '../../routes/DailyPage';
import { mockFetch, renderRoutes } from '../../test/utils';
import { AppShell } from '../layout/AppShell';

function TestPage() {
  useCommands([
    {
      id: 'wave',
      words: ['wave'],
      summary: 'Wave at the chef',
      group: 'page',
      args: [
        {
          name: 'hand',
          kind: 'choice',
          optional: true,
          choices: () => [{ value: 'left' }, { value: 'right' }],
        },
      ],
      run: ({ hand }) => ({ message: `Waved ${String(hand ?? 'both')} hands.` }),
    },
    {
      id: 'wipe',
      words: ['wipe'],
      summary: 'Wipe the counter',
      group: 'page',
      confirm: () => 'Wipe it all? Type y to confirm.',
      run: () => ({ message: 'Wiped.', stay: true }),
    },
  ]);
  return (
    <>
      <h1>Test page</h1>
      <input aria-label="Type the passage here" />
    </>
  );
}

const said = (text: string | RegExp) =>
  within(screen.getByRole('list', { name: 'Results' })).getByText(text);
const panel = () => screen.queryByRole('combobox', { name: /Command|confirm/ });
const ctrlK = () =>
  act(
    () =>
      void fireEvent.keyDown(document.activeElement ?? document.body, { key: 'k', ctrlKey: true }),
  );

function RacingPage({ racing }: { racing: boolean }) {
  useCommandLineNote('The race is still going.', racing);
  return <h1>Racing</h1>;
}

function open(routes = [{ path: '/', element: <TestPage /> }], path = '/') {
  vi.stubGlobal('fetch', mockFetch({}));
  return renderRoutes([{ element: <AppShell />, children: routes }], path);
}

afterEach(() => {
  resetCommandLineForTests();
  resetKeysForTests();
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe('the command line', () => {
  it('opens on Ctrl+K and /, takes the keys, and gives the focus back', async () => {
    open();
    const typing = screen.getByRole('textbox', { name: 'Type the passage here' });
    typing.focus();
    // a slash in a text field is typed, not a shortcut
    expect(fireEvent.keyDown(typing, { key: '/' })).toBe(true);
    expect(panel()).toBeNull();

    ctrlK();
    expect(panel()).toHaveFocus();
    expect(keysTaken()).toBe(true);
    fireEvent.keyDown(panel()!, { key: 'Escape' });
    expect(panel()).toBeNull();
    expect(keysTaken()).toBe(false);
    expect(typing).toHaveFocus();

    act(() => typing.blur());
    act(() => void fireEvent.keyDown(document.body, { key: '/' }));
    expect(panel()).toHaveFocus();
    ctrlK();
    expect(panel()).toBeNull();

    await userEvent.click(screen.getByRole('button', { name: 'Command line' }));
    expect(panel()).toHaveFocus();
  });

  it('completes with Tab, runs with Enter and closes with a toast', async () => {
    open();
    ctrlK();
    await userEvent.type(panel()!, 'wa');
    expect(screen.getByRole('option', { name: /^wave/ })).toBeInTheDocument();
    await userEvent.keyboard('{Tab}');
    expect(panel()).toHaveValue('wave ');
    await userEvent.keyboard('{ArrowDown}{ArrowDown}');
    expect(screen.getByRole('option', { name: /wave right/ })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(panel()).toHaveAttribute('aria-activedescendant', 'command-option-1');
    await userEvent.keyboard('{Enter}');
    expect(panel()).toBeNull();
    expect(await screen.findByText('Waved right hands.')).toBeInTheDocument();
  });

  it('explains errors, keeps help open, asks before a confirmed command, and remembers', async () => {
    open();
    ctrlK();
    await userEvent.type(panel()!, 'wav left{Enter}');
    // one result: "wav" resolves to wave
    expect(panel()).toBeNull();
    ctrlK();
    await userEvent.type(panel()!, 'wvae{Enter}');
    expect(said('Unknown command "wvae". Did you mean "wave"?')).toBeInTheDocument();
    await userEvent.type(panel()!, 'help{Enter}');
    expect(
      said(
        /^On this page: wave – Wave at the chef wipe – Wipe the counter Play: play – .* Go: go – .* Looks: .* Help: help – /,
      ),
    ).toBeInTheDocument();
    expect(panel()).toHaveFocus();

    await userEvent.type(panel()!, 'wipe{Enter}');
    expect(said('Wipe it all? Type y to confirm.')).toBeInTheDocument();
    expect(panel()).toHaveAccessibleName('Wipe it all? Type y to confirm.');
    await userEvent.type(panel()!, 'n{Enter}');
    expect(said('Cancelled.')).toBeInTheDocument();
    await userEvent.type(panel()!, 'wipe{Enter}y{Enter}');
    expect(said('Wiped.')).toBeInTheDocument();

    // ↑ from an empty line walks back through what ran
    await userEvent.keyboard('{ArrowUp}');
    expect(panel()).toHaveValue('wipe');
    await userEvent.keyboard('{ArrowUp}{ArrowUp}');
    expect(panel()).toHaveValue('wvae');
    await userEvent.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}');
    expect(panel()).toHaveValue('');
    expect(JSON.parse(localStorage.getItem('sr.cmdHistory')!)).toEqual([
      'wipe',
      'help',
      'wvae',
      'wav left',
    ]);
  });

  it('runs the global commands from any page', async () => {
    const { router } = open([
      { path: '/', element: <TestPage /> },
      { path: '/boss', element: <h1>Boss</h1> },
      { path: '/practice', element: <h1>Practice</h1> },
    ]);
    ctrlK();
    await userEvent.type(panel()!, 'play boss{Enter}');
    expect(router.state.location.pathname).toBe('/boss');
    expect(panel()).toBeNull();
    ctrlK();
    await userEvent.type(panel()!, 'play practice --fog whiteout{Enter}');
    expect(router.state.location.pathname + router.state.location.search).toBe(
      '/practice?mode=fog&fog=whiteout',
    );
    ctrlK();
    await userEvent.type(panel()!, 'motion off{Enter}');
    expect(await screen.findByText('Reduced motion on.')).toBeInTheDocument();
    expect(document.documentElement).toHaveClass('reduce-motion');
  });

  it('says when a shared race goes on behind it', () => {
    const view = open([{ path: '/', element: <RacingPage racing /> }]);
    ctrlK();
    expect(panel()).toHaveAccessibleDescription('The race is still going.');
    view.unmount();
    resetCommandLineForTests();
    open([{ path: '/', element: <RacingPage racing={false} /> }]);
    ctrlK();
    expect(panel()).toHaveFocus();
    expect(screen.queryByText('The race is still going.')).toBeNull();
  });

  it('stays shut during the Daily Special try and opens on its result', async () => {
    const passage = { id: 'p', text: 'ab', title: 'T', author: 'A', year: 1900, kind: 'prose' };
    let current: object = { date: 'd', status: 'none', result: null, streak: 0, resetsAt: 0 };
    vi.stubGlobal(
      'fetch',
      mockFetch({
        'GET /api/daily': () => current,
        'GET /api/daily/board': { date: 'd', rows: [], you: null },
        'POST /api/daily/start': { date: 'd', passage: { ...passage, language: null } },
        'POST /api/daily/finish': () => {
          current = {
            ...current,
            status: 'finished',
            result: { wpm: 1, accuracy: 100, durationMs: 1, rank: 1 },
          };
          return {
            result: { wpm: 1, accuracy: 100, durationMs: 1 },
            rank: 1,
            streak: 1,
            unlocked: [],
          };
        },
      }),
    );
    renderRoutes(
      [
        {
          element: <AppShell />,
          children: [{ path: '/daily', element: <DailyPage countdownMs={30} /> }],
        },
      ],
      '/daily',
    );
    await userEvent.click(await screen.findByRole('button', { name: "Start today's special" }));
    const input = await screen.findByRole('textbox', { name: 'Type the passage here' });
    expect(screen.getByRole('button', { name: 'Command line' })).toBeDisabled();
    ctrlK();
    expect(panel()).toBeNull();
    await vi.waitFor(() => expect(input).not.toHaveAttribute('readonly'), { timeout: 2000 });
    act(() => void fireEvent.keyDown(document.body, { key: '/' }));
    expect(panel()).toBeNull();
    await userEvent.type(input, 'ab');
    await screen.findByText('Finished! Nicely rolled.');
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Command line' })).not.toBeDisabled(),
    );
    ctrlK();
    expect(panel()).toHaveFocus();
  });
});

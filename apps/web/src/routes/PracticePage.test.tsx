import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen } from '@testing-library/react';
import {
  closeCommandLine,
  openCommandLine,
  resetCommandLineForTests,
} from '../commands/commandLineStore';
import { takeKeys } from '../lib/keyboard';
import userEvent from '@testing-library/user-event';
import { PracticePage } from './PracticePage';
import { command, WithCommands } from '../test/commands';
import { mockFetch, renderRoutes, renderWithProviders } from '../test/utils';
import { MemoryRouter } from 'react-router';

const PASSAGE = {
  id: 'p1',
  text: 'ab cd',
  title: 'Test',
  author: 'Tester',
  year: 1900,
  kind: 'prose',
  language: null,
};

describe('PracticePage', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    resetCommandLineForTests();
  });

  it('is set up and played again from the command line', async () => {
    const random = vi.fn(() => ({ passage: PASSAGE }));
    vi.stubGlobal('fetch', mockFetch({ 'GET /api/passages/random': random }));
    const { router } = renderRoutes(
      [
        {
          path: '/practice',
          element: (
            <WithCommands>
              <PracticePage countdownMs={50} />
            </WithCommands>
          ),
        },
      ],
      '/practice',
    );
    await screen.findByRole('textbox', { name: 'Type the passage here' });
    await command('mode fog');
    await command('fog whiteout');
    await command('difficulty 3');
    expect(router.state.location.search).toBe('?mode=fog&fog=whiteout&difficulty=3');
    await command('mode classic');
    await command('guide on');
    expect(screen.getByRole('checkbox', { name: 'Finger guide' })).toBeChecked();
    // each change of mode rolled a new passage
    const input = await screen.findByRole('textbox', { name: 'Type the passage here' });
    await vi.waitFor(() => expect(input).not.toHaveAttribute('readonly'), { timeout: 2000 });
    await userEvent.type(input, 'ab cd');
    expect(await screen.findByRole('button', { name: 'Practice again' })).toBeInTheDocument();
    const asked = random.mock.calls.length;
    await command('again');
    await vi.waitFor(() => expect(random.mock.calls.length).toBe(asked + 1));
  });

  it('pauses while the command line is open, then counts down again', async () => {
    vi.stubGlobal('fetch', mockFetch({ 'GET /api/passages/random': { passage: PASSAGE } }));
    renderWithProviders(
      <MemoryRouter>
        <PracticePage countdownMs={50} />
      </MemoryRouter>,
    );
    const input = await screen.findByRole('textbox', { name: 'Type the passage here' });
    await vi.waitFor(() => expect(input).not.toHaveAttribute('readonly'), { timeout: 2000 });
    act(() => void openCommandLine());
    expect(screen.getByText('Paused')).toBeInTheDocument();
    expect(input).toHaveAttribute('readonly');

    act(() => closeCommandLine());
    expect(screen.queryByText('Paused')).toBeNull();
    expect(input).toHaveAttribute('readonly');
    await vi.waitFor(() => expect(input).not.toHaveAttribute('readonly'), { timeout: 2000 });
  });

  it('plays a full practice race and shows results', async () => {
    vi.stubGlobal(
      'fetch',
      mockFetch({
        'GET /api/passages/random': { passage: PASSAGE },
        'POST /api/practice/results': {
          result: { place: null, wpm: 50, accuracy: 100, durationMs: 1000 },
        },
      }),
    );
    renderWithProviders(
      <MemoryRouter>
        <PracticePage countdownMs={50} />
      </MemoryRouter>,
    );

    const input = await screen.findByRole('textbox', { name: 'Type the passage here' });
    // wait for GO (input unlocks)
    await vi.waitFor(() => expect(input).not.toHaveAttribute('readonly'), { timeout: 2000 });
    await userEvent.type(input, 'ab cd');

    expect(await screen.findByRole('button', { name: 'Practice again' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Retry this text' })).toBeInTheDocument();
    expect(screen.getByText('Fresh off the belt!')).toBeInTheDocument();
    expect(screen.getByText('Test — Tester (1900)')).toBeInTheDocument();
    expect(await screen.findByText('Saved to your profile ✓')).toBeInTheDocument();
  });

  it('takes a new passage on Esc, but not while the keys are taken', async () => {
    const random = vi.fn(() => ({ passage: PASSAGE }));
    vi.stubGlobal('fetch', mockFetch({ 'GET /api/passages/random': random }));
    renderWithProviders(
      <MemoryRouter>
        <PracticePage countdownMs={50} />
      </MemoryRouter>,
    );
    await screen.findByRole('textbox', { name: 'Type the passage here' });
    const asked = random.mock.calls.length;
    const release = takeKeys('test');
    fireEvent.keyDown(document.body, { key: 'Escape' });
    await new Promise((r) => setTimeout(r, 50));
    expect(random.mock.calls.length).toBe(asked);
    release();
    fireEvent.keyDown(document.body, { key: 'Escape' });
    await vi.waitFor(() => expect(random.mock.calls.length).toBe(asked + 1));
  });

  it('shows an error with retry when the passage cannot load', async () => {
    vi.stubGlobal('fetch', mockFetch({}));
    renderWithProviders(
      <MemoryRouter>
        <PracticePage countdownMs={50} />
      </MemoryRouter>,
    );
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });
});

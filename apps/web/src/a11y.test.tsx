/// <reference types="node" />
// Vitest stubs out CSS imports, so the stylesheet is read from disk.
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { RaceSnapshot } from '@sushi/shared';
import { CountdownOverlay } from './components/race/CountdownOverlay';
import { PassageText } from './components/race/PassageText';
import { routes } from './router';
import { setSocketForTests } from './lib/socket';
import { createFakeSocket } from './test/fakeSocket';
import { makeRacer } from './test/fixtures';
import { mockFetch, renderRoutes } from './test/utils';

const snapshot: RaceSnapshot = {
  raceId: 'r1',
  channelId: 'c1',
  mode: 'PUBLIC',
  roomCode: null,
  status: 'COUNTDOWN',
  passage: {
    id: 'p',
    text: 'ab cd',
    title: 'T',
    author: 'A',
    year: 1900,
    kind: 'prose',
    language: null,
  },
  racers: [makeRacer({ racerId: 'g:me', slot: 0, status: 'WAITING' })],
  rules: { suddenDeath: false, fog: null, language: null },
  maxRacers: 5,
  spectatorCount: 0,
  you: 'g:me',
  youCommitted: 0,
  fillEndsAt: null,
  goAt: Date.now() + 60_000,
  endsAt: null,
  serverNow: Date.now(),
};

const css = readFileSync('src/styles/index.css', 'utf8');

/** every button must be nameable: visible text, or an aria-label */
function expectNamedButtons() {
  const buttons = [...document.querySelectorAll('button')];
  expect(buttons.length).toBeGreaterThan(0);
  for (const b of buttons) {
    const name = (b.textContent ?? '').trim() || b.getAttribute('aria-label');
    expect(name, b.outerHTML).toBeTruthy();
  }
}

describe('accessibility', () => {
  afterEach(async () => {
    cleanup();
    await new Promise((r) => setTimeout(r, 0));
    setSocketForTests(null);
    vi.unstubAllGlobals();
    document.documentElement.classList.remove('reduce-motion');
    localStorage.clear();
    sessionStorage.clear();
  });

  it('moves focus to the page heading on route change, not on first load', async () => {
    vi.stubGlobal(
      'fetch',
      mockFetch({
        '/api/stats/live': { racesRunning: 0, racersOnline: 0 },
        '/api/leaderboard': { rows: [], you: null },
      }),
    );
    const { router } = renderRoutes(routes, '/');
    expect(screen.getByRole('heading', { level: 1 })).not.toHaveFocus();
    await userEvent.click(screen.getByRole('link', { name: 'Leaderboard' }));
    await waitFor(() =>
      expect(screen.getByRole('heading', { level: 1, name: 'Leaderboard' })).toHaveFocus(),
    );
    await act(() => router.navigate('/nowhere'));
    await waitFor(() => expect(screen.getByRole('heading', { level: 1 })).toHaveFocus());
    expect(screen.getByRole('link', { name: 'Back home' })).toBeInTheDocument();
  });

  it('has a skip link first and a focusable main region', async () => {
    vi.stubGlobal('fetch', mockFetch({}));
    renderRoutes(routes, '/nowhere');
    await userEvent.tab();
    expect(screen.getByRole('link', { name: 'Skip to content' })).toHaveFocus();
    expect(screen.getByRole('main')).toHaveAttribute('tabindex', '-1');
  });

  it('announces the countdown assertively', () => {
    render(<CountdownOverlay msLeft={2000} />);
    expect(screen.getByRole('status')).toHaveAttribute('aria-live', 'assertive');
  });

  it('describes the passage with the next word, per committed word', () => {
    const { rerender } = render(<PassageText text="ab cd" committed={0} input="a" />);
    const passage = screen.getByLabelText('Passage to type');
    const description = () =>
      document.getElementById(passage.getAttribute('aria-describedby')!)!.textContent;
    expect(description()).toBe('Next word: ab');
    rerender(<PassageText text="ab cd" committed={3} input="" />);
    expect(description()).toBe('Next word: cd');
  });

  it('turns off the belt animation from the header menu', async () => {
    const fake = createFakeSocket();
    fake.respond('queue:join', () => ({ ok: true, data: snapshot }));
    setSocketForTests(fake.socket);
    renderRoutes(routes, '/race');
    await screen.findByText('Public race · Get ready!');
    await userEvent.click(screen.getByRole('button', { name: /Guest Wasabi 482/ }));
    const toggle = screen.getByRole('menuitemcheckbox', { name: 'Reduce motion' });
    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-checked', 'true');
    expect(document.documentElement).toHaveClass('reduce-motion');
    // the belt carries the class the reduced-motion stylesheet removes the animation from
    expect(document.querySelector('.belt')).toHaveClass('belt-move');
    expect(css).toMatch(/\.reduce-motion \.belt-move,[\s\S]*?animation: none !important;/);
  });

  it('names every button on the header and race page', async () => {
    const fake = createFakeSocket();
    fake.respond('queue:join', () => ({ ok: true, data: snapshot }));
    setSocketForTests(fake.socket);
    renderRoutes(routes, '/race');
    await screen.findByText('Public race · Get ready!');
    expectNamedButtons();
  });
});

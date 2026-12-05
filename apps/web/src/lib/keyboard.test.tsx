import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router';
import type { RaidSnapshot } from '@sushi/shared';
import { KeyCapture } from '../components/defense/KeyCapture';
import { AccountMenu } from '../components/layout/AccountMenu';
import { Header } from '../components/layout/Header';
import { EmoteBar } from '../components/race/EmoteBar';
import { useEnterKey } from '../hooks/useEnterKey';
import { useRaidTasks } from '../hooks/useRaidTasks';
import { createFakeSocket } from '../test/fakeSocket';
import { mockFetch, renderWithProviders } from '../test/utils';
import { keysTaken, resetKeysForTests, takeKeys, useKeysTaken } from './keyboard';
import { setSocketForTests } from './socket';

const press = (key: string, init: KeyboardEventInit = {}) =>
  act(() => void fireEvent.keyDown(document.body, { key, ...init }));

afterEach(() => {
  resetKeysForTests();
  setSocketForTests(null);
  vi.unstubAllGlobals();
});

describe('keyboard ownership', () => {
  it('is held until every owner lets go, each with its own release', () => {
    const { result } = renderHook(() => useKeysTaken());
    expect(result.current).toBe(false);
    let releaseA = () => {};
    let releaseB = () => {};
    act(() => {
      releaseA = takeKeys('a');
      releaseB = takeKeys('b');
    });
    expect(result.current).toBe(true);
    act(() => {
      releaseA();
      releaseA();
    });
    expect(keysTaken()).toBe(true);
    act(() => releaseB());
    expect(result.current).toBe(false);
  });
});

describe('page listeners ignore keys while they are taken', () => {
  /** runs `check` with the keys taken (expecting nothing) and again once released */
  async function heldThenFree(trigger: () => void | Promise<void>, happened: () => boolean) {
    const release = takeKeys('test');
    await trigger();
    expect(happened()).toBe(false);
    release();
    await trigger();
    expect(happened()).toBe(true);
  }

  it('Enter to go again', async () => {
    const onEnter = vi.fn();
    renderHook(() => useEnterKey(onEnter));
    await heldThenFree(
      () => press('Enter'),
      () => onEnter.mock.calls.length > 0,
    );
  });

  it('the game keyboard of Belt Defense', async () => {
    const onEscape = vi.fn();
    render(<KeyCapture onChar={vi.fn()} onEscape={onEscape} onBackspace={vi.fn()} hint="Type" />);
    await heldThenFree(
      () => press('Escape'),
      () => onEscape.mock.calls.length > 0,
    );
  });

  it('emote shortcuts', async () => {
    vi.stubGlobal('fetch', mockFetch({ 'GET /api/settings': { emotesEnabled: true } }));
    const fake = createFakeSocket();
    setSocketForTests(fake.socket);
    renderWithProviders(<EmoteBar muted={false} onMuted={vi.fn()} />);
    await screen.findByRole('group', { name: 'Emotes' });
    await heldThenFree(
      () => press('1', { altKey: true, code: 'Digit1' }),
      () => fake.emitted.some((e) => e.event === 'race:emote'),
    );
  });

  it('choosing a teammate’s task in a raid', async () => {
    const snap: RaidSnapshot = {
      raidId: 'r',
      code: 'ABC234',
      status: 'FIGHT',
      hp: 10,
      maxHp: 10,
      phase: 1,
      players: [],
      tasks: [
        { id: 't', kind: 'RESCUE', assignee: null, target: 'b', word: 'ladle', endsAt: null },
      ],
      steamUntil: null,
      windingUp: false,
      endsAt: null,
      seed: 1,
      you: 'a',
      serverNow: 0,
    };
    const player = { connected: true, hearts: 3, downed: false, damage: 0, saves: 0, revives: 0 };
    const common = { displayName: 'x', sushi: 'tamago' as const, isHost: false };
    snap.players = [
      { playerId: 'a', ...common, ...player, frozen: false },
      { playerId: 'b', ...common, ...player, frozen: true },
    ];
    const { result } = renderHook(() => useRaidTasks(snap));
    await heldThenFree(
      () => press('Escape'),
      () => result.current.choosing,
    );
  });

  it('closing the header menu', async () => {
    renderWithProviders(
      <MemoryRouter>
        <Header account={<span />} />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Open menu' }));
    await heldThenFree(
      () => press('Escape'),
      () => !!screen.queryByRole('button', { name: 'Open menu' }),
    );
  });

  it('closing the account menu', async () => {
    renderWithProviders(
      <MemoryRouter>
        <AccountMenu />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole('button', { name: /Guest/ }));
    expect(screen.getByRole('menu')).toBeInTheDocument();
    await heldThenFree(
      () => press('Escape'),
      () => !screen.queryByRole('menu'),
    );
  });
});

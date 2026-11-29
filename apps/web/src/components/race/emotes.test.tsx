import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { setSocketForTests } from '../../lib/socket';
import { RacePage } from '../../routes/RacePage';
import { createFakeSocket } from '../../test/fakeSocket';
import { makeRacer, makeSnapshot } from '../../test/fixtures';
import { mockFetch, renderRoutes } from '../../test/utils';

const me = 'g:guest-1';

describe('race emotes', () => {
  afterEach(() => {
    cleanup();
    setSocketForTests(null);
    vi.useRealTimers();
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  async function open(
    settings: object = { emotesEnabled: true },
    status: 'RACING' | 'FINISHED' = 'RACING',
  ) {
    vi.stubGlobal('fetch', mockFetch({ 'GET /api/settings': settings }));
    const fake = createFakeSocket();
    const snapshot = makeSnapshot({
      status,
      you: me,
      goAt: Date.now() - 1000,
      racers: [
        makeRacer({ racerId: me, slot: 0, status: status === 'RACING' ? 'RACING' : 'FINISHED' }),
        makeRacer({ racerId: 'b:1', slot: 1, displayName: 'Maki Bot', isBot: true }),
      ],
    });
    fake.respond('queue:join', () => ({ ok: true, data: snapshot }));
    setSocketForTests(fake.socket);
    renderRoutes([{ path: '/race', element: <RacePage /> }], '/race');
    await screen.findByRole('heading', { level: 1 });
    return fake;
  }
  const sent = (fake: ReturnType<typeof createFakeSocket>) =>
    fake.emitted.filter((e) => e.event === 'race:emote').map((e) => e.payload);

  it('sends with Alt and a digit, keeping the typing focus', async () => {
    const fake = await open();
    const input = await screen.findByRole('textbox', { name: 'Type the passage here' });
    await vi.waitFor(() => expect(input).toHaveFocus());
    await screen.findByRole('group', { name: 'Emotes' });
    const press = (init: KeyboardEventInit) => fireEvent.keyDown(input, init);
    expect(press({ altKey: true, code: 'Digit2' })).toBe(false); // default prevented
    press({ altKey: true, ctrlKey: true, code: 'Digit3' }); // AltGr
    press({ code: 'Digit4' });
    press({ altKey: true, code: 'Digit9' });
    expect(sent(fake)).toEqual([{ emoteId: 'slow' }]);

    const button = await screen.findByRole('button', { name: /Good game/ });
    expect(button).toHaveTextContent('Alt+6');
    expect(fireEvent.mouseDown(button)).toBe(false);
    fireEvent.click(button);
    expect(input).toHaveFocus();
    expect(sent(fake)).toHaveLength(2);
    expect(screen.queryByRole('button', { name: /Too easy/ })).toBeNull(); // locked
  });

  it('shows a bubble for two seconds, unless muted', async () => {
    const fake = await open();
    await screen.findByRole('group', { name: 'Emotes' });
    vi.useFakeTimers();
    act(() => fake.serverEmit('race:emote', { racerId: 'b:1', emoteId: 'gg' }));
    expect(screen.getByTestId('bubble')).toHaveTextContent('Good game');
    // nothing is read out while the race runs
    expect(screen.getByTestId('emote-announcer')).toBeEmptyDOMElement();
    act(() => void vi.advanceTimersByTime(2000));
    expect(screen.queryByTestId('bubble')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Mute emotes' }));
    expect(localStorage.getItem('sr.muteEmotes')).toBe('1');
    act(() => fake.serverEmit('race:emote', { racerId: 'b:1', emoteId: 'hi' }));
    expect(screen.queryByTestId('bubble')).toBeNull();
  });

  it('reads emotes out once the race is over', async () => {
    const fake = await open(undefined, 'FINISHED');
    act(() => fake.serverEmit('race:emote', { racerId: 'b:1', emoteId: 'again' }));
    expect(screen.getByTestId('emote-announcer')).toHaveTextContent('Maki Bot: Rematch?');
  });

  it('hides the bar and ignores the keys when the server has emotes off', async () => {
    const fake = await open({ emotesEnabled: false });
    await screen.findByRole('textbox', { name: 'Type the passage here' });
    await act(() => new Promise((r) => setTimeout(r, 20))); // the settings have arrived
    expect(screen.queryByRole('group', { name: 'Emotes' })).toBeNull();
    fireEvent.keyDown(window, { altKey: true, code: 'Digit1' });
    expect(sent(fake)).toEqual([]);
  });
});

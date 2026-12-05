import { command, WithCommands } from '../test/commands';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { RacerDTO, RaceSnapshot } from '@sushi/shared';
import { takeKeys } from '../lib/keyboard';
import { setSocketForTests } from '../lib/socket';
import { createFakeSocket } from '../test/fakeSocket';
import { makeRacer } from '../test/fixtures';
import { renderRoutes } from '../test/utils';
import { RoomPage } from './RoomPage';

const me = (p: Partial<RacerDTO> = {}) =>
  makeRacer({ racerId: 'g:me', slot: 0, status: 'WAITING', displayName: 'Me', ...p });
const bot = makeRacer({
  racerId: 'b:1',
  slot: 1,
  isBot: true,
  status: 'WAITING',
  displayName: 'Kappa Chan',
});

function snapshot(p: Partial<RaceSnapshot> = {}): RaceSnapshot {
  return {
    raceId: 'r1',
    channelId: 'c1',
    mode: 'PRIVATE',
    roomCode: 'ABC234',
    status: 'WAITING',
    passage: {
      id: 'p',
      text: 'ab cd',
      title: 'T',
      author: 'A',
      year: 1900,
      kind: 'prose',
      language: null,
    },
    racers: [me({ isHost: true })],
    rules: { suddenDeath: false, fog: null, language: null },
    maxRacers: 10,
    spectatorCount: 0,
    you: 'g:me',
    youCommitted: 0,
    fillEndsAt: null,
    goAt: null,
    endsAt: null,
    serverNow: Date.now(),
    ...p,
  };
}

describe('RoomPage', () => {
  let fake: ReturnType<typeof createFakeSocket>;
  beforeEach(() => {
    fake = createFakeSocket();
    setSocketForTests(fake.socket);
  });
  afterEach(async () => {
    // unmount and let the deferred race:leave run before the next test
    cleanup();
    await new Promise((r) => setTimeout(r, 0));
    setSocketForTests(null);
    sessionStorage.clear();
  });

  function open(join: unknown, path = '/r/abc234') {
    fake.respond('room:join', () => join);
    return renderRoutes(
      [
        { path: '/', element: <p>home</p> },
        { path: '/r/:code', element: <RoomPage /> },
      ],
      path,
    );
  }
  const sent = (event: string) => fake.emitted.filter((e) => e.event === event);

  it('joins with the normalized code and shows the invite', async () => {
    open({ ok: true, data: snapshot() });
    expect(await screen.findByText('Your table is ready.')).toBeInTheDocument();
    expect(sent('room:join')[0]?.payload).toEqual({ code: 'ABC234', spectator: false });
    expect(screen.getByTestId('room-code')).toHaveTextContent('ABC234');
    expect(screen.getByDisplayValue(`${window.location.origin}/r/ABC234`)).toBeInTheDocument();
    expect(screen.getByText('Racers (1/10)')).toBeInTheDocument();
  });

  it('gives the host Add bot and Start, with Start disabled for a lone racer', async () => {
    open({ ok: true, data: snapshot() });
    const start = await screen.findByRole('button', { name: 'Start race' });
    expect(start).toBeDisabled();
    expect(start).toHaveAttribute('title', 'Need at least 2 racers');
    await userEvent.click(screen.getByRole('button', { name: 'Add bot' }));
    expect(sent('room:addBot')).toHaveLength(1);

    act(() => fake.serverEmit('race:state', snapshot({ racers: [me({ isHost: true }), bot] })));
    expect(start).toBeEnabled();
    await userEvent.click(screen.getByRole('button', { name: 'Remove bot Kappa Chan' }));
    expect(sent('room:removeBot')[0]?.payload).toEqual({ racerId: 'b:1' });
    await userEvent.click(start);
    expect(sent('room:start')).toHaveLength(1);
  });

  it('lets the host run the table from the command line', async () => {
    fake.respond('room:join', () => ({ ok: true, data: snapshot() }));
    renderRoutes(
      [
        { path: '/', element: <p>home</p> },
        {
          path: '/r/:code',
          element: (
            <WithCommands>
              <RoomPage />
            </WithCommands>
          ),
        },
      ],
      '/r/abc234',
    );
    await screen.findByText('Your table is ready.');
    expect(await command('start')).toBe('Need at least 2 racers.');
    await command('bot');
    expect(sent('room:addBot')).toHaveLength(1);
    await command('rules fog whiteout');
    expect(sent('room:setRules').map((e) => e.payload)).toEqual([
      { suddenDeath: false, fog: 'WHITEOUT', language: null },
    ]);
    expect(await command('rules sudden whiteout')).toBe('Sudden Death is on or off.');

    act(() => fake.serverEmit('race:state', snapshot({ racers: [me({ isHost: true }), bot] })));
    await command('start');
    expect(sent('room:start')).toHaveLength(1);
    act(() =>
      fake.serverEmit(
        'race:state',
        snapshot({
          status: 'FINISHED',
          goAt: Date.now() - 5000,
          racers: [me({ isHost: true, status: 'FINISHED', place: 1, wpm: 50 }), bot],
        }),
      ),
    );
    await command('again');
    expect(sent('room:rematch')).toHaveLength(1);
    await command('leave');
    expect(await screen.findByText('home')).toBeInTheDocument();
  });

  it('shows guests the waiting line and no host controls', async () => {
    open({ ok: true, data: snapshot({ racers: [me(), bot] }) });
    expect(await screen.findByText('Waiting for the host to start the race…')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Start race' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add bot' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Remove bot/ })).not.toBeInTheDocument();
  });

  it('watches without taking a seat with ?watch=1', async () => {
    open({ ok: true, data: snapshot({ you: null, racers: [bot] }) }, '/r/ABC234?watch=1');
    await screen.findByText('Your table is ready.');
    expect(sent('room:join').map((e) => e.payload)).toEqual([{ code: 'ABC234', spectator: true }]);
    expect(screen.queryByText(/physical keyboard/)).toBeNull();
  });

  it('lets the host change the table rules', async () => {
    open({ ok: true, data: snapshot() });
    const box = await screen.findByRole('checkbox', { name: 'Sudden Death' });
    expect(box).toHaveAccessibleDescription('One wrong key and you’re out.'.replace('’', "'"));
    await userEvent.click(box);
    expect(sent('room:setRules').map((e) => e.payload)).toEqual([
      { suddenDeath: true, fog: null, language: null },
    ]);
  });

  it('lets the host pick a Fog of Rice level', async () => {
    open({ ok: true, data: snapshot() });
    const select = await screen.findByRole('combobox', { name: 'Fog of Rice' });
    expect([...select.querySelectorAll('option')].map((o) => o.textContent)).toEqual([
      'Off',
      'Mist',
      'Fog',
      'Whiteout',
    ]);
    await userEvent.selectOptions(select, 'Whiteout');
    expect(sent('room:setRules').map((e) => e.payload)).toEqual([
      { suddenDeath: false, fog: 'WHITEOUT', language: null },
    ]);
  });

  it('lets the host open the Code Kitchen', async () => {
    open({ ok: true, data: snapshot() });
    const select = await screen.findByRole('combobox', { name: 'Code Kitchen' });
    expect([...select.querySelectorAll('option')].map((o) => o.textContent)).toEqual([
      'Off',
      'Python',
      'JavaScript',
      'C',
    ]);
    await userEvent.selectOptions(select, 'C');
    expect(sent('room:setRules').map((e) => e.payload)).toEqual([
      { suddenDeath: false, fog: null, language: 'c' },
    ]);
  });

  it('describes both rules to guests', async () => {
    open({
      ok: true,
      data: snapshot({
        racers: [me(), bot],
        rules: { suddenDeath: true, fog: 'MIST', language: null },
      }),
    });
    expect(await screen.findByText('Rules: Sudden Death · Fog (Mist)')).toBeInTheDocument();
  });

  it('shows guests the rules in force', async () => {
    open({
      ok: true,
      data: snapshot({
        racers: [me(), bot],
        rules: { suddenDeath: true, fog: null, language: null },
      }),
    });
    expect(await screen.findByText('Rules: Sudden Death')).toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: 'Sudden Death' })).toBeNull();
  });

  it('offers a rematch to the host and a waiting button to others', async () => {
    const finished = (isHost: boolean) =>
      snapshot({
        status: 'FINISHED',
        goAt: Date.now() - 5000,
        racers: [me({ isHost, status: 'FINISHED', place: 1, wpm: 50 })],
      });
    open({ ok: true, data: finished(true) });
    const again = await screen.findByRole('button', { name: 'Race again' });
    await waitFor(() => expect(again).toHaveFocus());
    await userEvent.click(again);
    expect(sent('room:rematch')).toHaveLength(1);

    act(() => fake.serverEmit('race:state', finished(false)));
    expect(screen.getByRole('button', { name: 'Waiting for host…' })).toBeDisabled();
  });

  it('brings back the typing focus on any key, but not while the keys are taken', async () => {
    open({
      ok: true,
      data: snapshot({
        status: 'RACING',
        goAt: Date.now() - 1000,
        racers: [me({ isHost: true, status: 'RACING' }), { ...bot, status: 'RACING' }],
      }),
    });
    const input = await screen.findByRole('textbox', { name: 'Type the passage here' });
    await waitFor(() => expect(input).toHaveFocus());
    act(() => input.blur());
    const release = takeKeys('test');
    act(() => void fireEvent.keyDown(document.body, { key: 'a' }));
    expect(input).not.toHaveFocus();
    release();
    act(() => void fireEvent.keyDown(document.body, { key: 'a' }));
    expect(input).toHaveFocus();
  });

  it('shows queued spectators the passage without an input', async () => {
    open({
      ok: true,
      data: snapshot({ status: 'RACING', you: null, goAt: Date.now(), spectatorCount: 1 }),
    });
    expect(await screen.findByText('Watching: 1')).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: 'Type the passage here' })).toBeNull();
  });

  it.each([
    ['ROOM_NOT_FOUND', 'Room not found. It may have closed after 30 minutes of inactivity.'],
    ['ROOM_FULL', 'This table is full (10/10).'],
  ])('renders the %s card', async (code, text) => {
    open({ ok: false, error: { code, message: 'server text' } });
    expect(await screen.findByText(text)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back home' })).toHaveAttribute('href', '/');
  });

  it('shows the server message when the room is closed', async () => {
    open({ ok: true, data: snapshot() });
    await screen.findByText('Your table is ready.');
    act(() =>
      fake.serverEmit('race:error', {
        code: 'ROOM_CLOSED',
        message: 'This room closed after 30 minutes of inactivity.',
      }),
    );
    expect(
      screen.getByText('This room closed after 30 minutes of inactivity.'),
    ).toBeInTheDocument();
  });
});

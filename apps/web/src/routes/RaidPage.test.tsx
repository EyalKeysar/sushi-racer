import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { raidWords, WORDS, type RaidPlayer, type RaidSnapshot } from '@sushi/shared';
import { setSocketForTests } from '../lib/socket';
import { createFakeSocket } from '../test/fakeSocket';
import { mockFetch, renderRoutes } from '../test/utils';
import { PlayPage } from './PlayPage';
import { RaidLobbyPage } from './RaidLobbyPage';
import { RaidPage } from './RaidPage';

const ME = 'g:guest-1';
const FRIEND = 'g:friend';

const player = (playerId: string, over: Partial<RaidPlayer> = {}): RaidPlayer => ({
  playerId,
  displayName: playerId === ME ? 'Me' : 'Friend',
  sushi: 'tamago',
  isHost: playerId === ME,
  connected: true,
  hearts: 3,
  downed: false,
  frozen: false,
  damage: 0,
  saves: 0,
  revives: 0,
  ...over,
});

const snapshot = (over: Partial<RaidSnapshot> = {}): RaidSnapshot => ({
  raidId: 'r1',
  code: 'ABC234',
  status: 'FIGHT',
  hp: 800,
  maxHp: 800,
  phase: 1,
  players: [player(ME), player(FRIEND)],
  tasks: [],
  steamUntil: null,
  windingUp: false,
  endsAt: Date.now() + 300_000,
  seed: 9,
  you: ME,
  serverNow: Date.now(),
  ...over,
});

describe('raid screen', () => {
  afterEach(() => {
    cleanup();
    setSocketForTests(null);
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  async function open(first: RaidSnapshot) {
    vi.stubGlobal('fetch', mockFetch({ 'GET /api/settings': { emotesEnabled: true } }));
    const fake = createFakeSocket();
    fake.respond('raid:join', () => ({ ok: true, data: first }));
    setSocketForTests(fake.socket);
    const view = renderRoutes(
      [
        { path: '/raid/:code', element: <RaidPage /> },
        { path: '/play', element: <p>Play</p> },
      ],
      '/raid/abc234',
    );
    await screen.findByRole('list', { name: 'Team' });
    const push = (next: Partial<RaidSnapshot>) =>
      act(() => fake.serverEmit('raid:state', snapshot(next)));
    const sent = (event: string) =>
      fake.emitted.filter((e) => e.event === event).map((e) => e.payload);
    return { ...view, fake, push, sent };
  }

  const main = () => screen.getByRole('textbox', { name: 'Type the passage here' });
  const type = (text: string) =>
    act(() => {
      const event = { inputType: 'insertText', data: text, cancelable: true, bubbles: true };
      main().dispatchEvent(new InputEvent('beforeinput', event));
    });
  const shield = () => screen.getByRole('textbox', { name: 'Shield word' });

  it('waits in the lobby for the host', async () => {
    const { sent, push } = await open(snapshot({ status: 'LOBBY', endsAt: null }));
    expect(sent('raid:join')).toEqual([{ code: 'ABC234' }]);
    expect(screen.getByDisplayValue(/\/raid\/ABC234$/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Start raid' }));
    expect(sent('raid:start')).toHaveLength(1);
    push({ status: 'LOBBY', players: [player(ME, { isHost: false })] });
    expect(screen.getByText('Waiting for the host to start the raid…')).toBeInTheDocument();
  });

  it('sends each finished word of your own text', async () => {
    const { sent } = await open(snapshot());
    const mine = raidWords(9, 0, 0, WORDS);
    await vi.waitFor(() =>
      expect(screen.getByLabelText('Passage to type').textContent).toContain(mine),
    );
    expect(main()).toHaveFocus();
    const [a, b] = mine.split(' ') as [string, string];
    type(`${a} ${b} `);
    expect(sent('raid:word')).toEqual([
      { raidId: 'r1', length: a.length },
      { raidId: 'r1', length: b.length },
    ]);
  });

  it('takes the focus for a task aimed at you, and gives it back', async () => {
    const { sent, push } = await open(snapshot());
    const task = {
      id: 't1',
      kind: 'SHIELD' as const,
      assignee: ME,
      target: ME,
      word: 'ladle',
      endsAt: Date.now() + 8000,
    };
    push({ tasks: [task] });
    expect(shield()).toHaveFocus();
    expect(main()).toHaveAttribute('readonly');
    expect(screen.getByTestId('raid-warning')).toHaveTextContent('Block! Type ladle.');
    fireEvent.change(shield(), { target: { value: 'ladle' } });
    expect(sent('raid:task')).toEqual([{ raidId: 'r1', taskId: 't1' }]);
    push({});
    expect(screen.queryByRole('textbox', { name: 'Shield word' })).toBeNull();
    expect(main()).toHaveFocus();
  });

  it('warns before the chef attacks, and ignores spaces around the word', async () => {
    const { sent, push } = await open(snapshot());
    push({ windingUp: true });
    expect(screen.getByText('Attack incoming! Finish your word.')).toBeInTheDocument();
    expect(screen.getByTestId('raid-warning')).toHaveTextContent('Attack incoming!');
    expect(document.querySelector('.boss-windup')).not.toBeNull();
    expect(main()).not.toHaveAttribute('readonly');
    const task = { id: 't1', kind: 'SHIELD' as const, assignee: ME, target: ME };
    push({ tasks: [{ ...task, word: 'ladle', endsAt: Date.now() + 8000 }] });
    expect(screen.queryByText('Attack incoming! Finish your word.')).toBeNull();
    fireEvent.change(shield(), { target: { value: 'la ' } });
    expect(shield()).toHaveValue('la');
    fireEvent.change(shield(), { target: { value: 'ladle' } });
    // still waiting for the server: a space must not send the word a second time
    fireEvent.change(shield(), { target: { value: 'ladle ' } });
    expect(sent('raid:task')).toHaveLength(1);
    push({});
    type(' ');
    expect(main()).toHaveValue('');
    expect(main()).not.toHaveAttribute('aria-invalid');
  });

  it('opens a teammate’s rescue with Escape and its number', async () => {
    const { sent, push } = await open(snapshot());
    push({
      players: [player(ME), player(FRIEND, { frozen: true })],
      tasks: [
        { id: 't7', kind: 'RESCUE', assignee: null, target: FRIEND, word: 'noodle', endsAt: null },
      ],
    });
    const trouble = screen.getByRole('list', { name: 'Teammates in trouble' });
    expect(trouble).toHaveTextContent('Rescue Friend');
    expect(screen.queryByRole('textbox', { name: 'Shield word' })).toBeNull();
    expect(screen.getByTestId('raid-warning')).toBeEmptyDOMElement(); // not aimed at you
    fireEvent.keyDown(main(), { key: 'Escape' });
    expect(screen.getByText(/^Press the number/)).toBeInTheDocument();
    expect(fireEvent.keyDown(main(), { key: '1' })).toBe(false); // the digit is not typed
    expect(shield()).toHaveFocus();
    fireEvent.keyDown(shield(), { key: 'Escape' });
    expect(main()).toHaveFocus();
    fireEvent.keyDown(main(), { key: 'Escape' });
    fireEvent.keyDown(main(), { key: '1' });
    fireEvent.change(shield(), { target: { value: 'noodle' } });
    expect(sent('raid:task')).toEqual([{ raidId: 'r1', taskId: 't7' }]);
  });

  it('locks your text while you are down, and fogs it in steam', async () => {
    const { push } = await open(snapshot());
    const hidden = () => document.querySelectorAll('[data-i].text-transparent').length;
    push({ steamUntil: Date.now() + 6000 });
    expect(screen.getByText(/Steam from the kitchen/)).toBeInTheDocument();
    const fogged = screen.getByLabelText('Passage to type').parentElement!.innerHTML;
    push({});
    expect(screen.queryByText(/Steam from the kitchen/)).toBeNull();
    expect(screen.getByLabelText('Passage to type').parentElement!.innerHTML).not.toBe(fogged);
    expect(hidden()).toBe(0);

    push({ players: [player(ME, { downed: true, hearts: 0 }), player(FRIEND)] });
    expect(main()).toHaveAttribute('readonly');
    expect(screen.getByText("You're down. A teammate can revive you.")).toBeInTheDocument();
    expect(
      within(screen.getByRole('list', { name: 'Team' })).getByText('Down'),
    ).toBeInTheDocument();
  });

  it('shows what everyone did, and lets the host fight again', async () => {
    const { sent, push } = await open(snapshot());
    push({
      status: 'WON',
      players: [player(ME, { damage: 300, saves: 1 }), player(FRIEND, { damage: 500, revives: 2 })],
    });
    expect(screen.getByRole('heading', { name: 'Order up! The chef is full.' })).toHaveFocus();
    const rows = within(screen.getByRole('table', { name: 'What each player did' }))
      .getAllByRole('row')
      .map((r) => r.textContent);
    expect(rows.slice(1)).toEqual(['Friend50002', 'Me (you)30010']);
    fireEvent.click(screen.getByRole('button', { name: 'Fight again' }));
    expect(sent('raid:rematch')).toHaveLength(1);
  });

  it('explains a refusal', async () => {
    vi.stubGlobal('fetch', mockFetch({}));
    const fake = createFakeSocket();
    fake.respond('raid:join', () => ({
      ok: false,
      error: { code: 'ROOM_CLOSED', message: 'x' },
    }));
    setSocketForTests(fake.socket);
    renderRoutes([{ path: '/raid/:code', element: <RaidPage /> }], '/raid/ABC234');
    expect(await screen.findByRole('alert')).toHaveTextContent('That raid already started.');
  });

  it('leaves when you walk away, and joins again after a reconnect', async () => {
    vi.useFakeTimers();
    const fake = createFakeSocket();
    vi.stubGlobal('fetch', mockFetch({}));
    fake.respond('raid:join', () => ({ ok: true, data: snapshot() }));
    setSocketForTests(fake.socket);
    const { router } = renderRoutes(
      [
        { path: '/raid/:code', element: <RaidPage /> },
        { path: '/play', element: <p>Play</p> },
      ],
      '/raid/ABC234',
    );
    await act(() => vi.advanceTimersByTimeAsync(0));
    act(() => fake.serverEmit('connect', undefined));
    const count = (event: string) => fake.emitted.filter((e) => e.event === event).length;
    expect(count('raid:join')).toBe(2);
    expect(count('raid:leave')).toBe(0);
    await act(() => router.navigate('/play'));
    await act(() => vi.advanceTimersByTimeAsync(0));
    expect(count('raid:leave')).toBe(1);
  });
});

describe('getting to a raid', () => {
  afterEach(() => {
    cleanup();
    setSocketForTests(null);
  });

  it('creates a table and goes there', async () => {
    const fake = createFakeSocket();
    fake.respond('raid:create', () => ({ ok: true, data: { code: 'XYZ789' } }));
    setSocketForTests(fake.socket);
    const { router } = renderRoutes(
      [
        { path: '/raid', element: <RaidLobbyPage /> },
        { path: '/raid/:code', element: <p>The table</p> },
      ],
      '/raid',
    );
    expect(await screen.findByText('The table')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/raid/XYZ789');
    expect(fake.emitted.filter((e) => e.event === 'raid:create')).toHaveLength(1);
  });

  it('joins by code from the Play page', () => {
    const { router } = renderRoutes(
      [
        { path: '/play', element: <PlayPage /> },
        { path: '/raid/:code', element: <p>The table</p> },
      ],
      '/play',
    );
    const join = screen.getByRole('button', { name: 'Join' });
    expect(join).toBeDisabled();
    fireEvent.change(screen.getByRole('textbox', { name: 'Have a raid code?' }), {
      target: { value: 'abc-234' },
    });
    fireEvent.click(join);
    expect(router.state.location.pathname).toBe('/raid/ABC234');
  });
});

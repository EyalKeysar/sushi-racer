import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  along,
  clearance,
  LAYOUT_IDS,
  LAYOUTS,
  MAP_H,
  MAP_W,
  stretch,
  towerPlace,
} from '../components/defense/maps';
import {
  closeCommandLine,
  openCommandLine,
  resetCommandLineForTests,
} from '../commands/commandLineStore';
import { command, WithCommands } from '../test/commands';
import { mockFetch, renderRoutes } from '../test/utils';
import { DefensePage } from './DefensePage';

describe('the belts', () => {
  it('place things by how far along they are', () => {
    const { points } = LAYOUTS.zigzag;
    expect(along(points, 0)).toMatchObject({ x: 0, y: 80 });
    expect(along(points, 1)).toMatchObject({ x: 1000, y: 420 });
    expect(along(points, 2)).toMatchObject({ x: 1000, y: 420 });
    const total = 800 + 170 + 600 + 170 + 800;
    expect(along(points, 885 / total)).toMatchObject({ x: 800, y: 165 });
  });

  it('mark the stretch a tower reaches', () => {
    const reach = stretch(LAYOUTS.zigzag.points, 0, 2).split(' ');
    expect(reach[0]).toBe('0.0,80.0');
    expect(reach.at(-1)).toBe('50.8,80.0');
  });

  it('keep every tower inside the picture', () => {
    for (const id of LAYOUT_IDS) {
      for (const position of [12, 27, 42, 57, 72, 87]) {
        const { x, y } = towerPlace(LAYOUTS[id].points, position);
        expect(x).toBeGreaterThan(0);
        expect(x).toBeLessThan(MAP_W);
        expect(y).toBeGreaterThan(0);
        expect(y).toBeLessThan(MAP_H);
        // not sitting on the belt
        expect(clearance(LAYOUTS[id].points, x, y)).toBeGreaterThan(35);
      }
    }
  });
});

describe('DefensePage', () => {
  const posts: Array<Record<string, unknown>> = [];
  beforeEach(() => {
    vi.useFakeTimers({
      toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date', 'performance'],
    });
    posts.length = 0;
    vi.stubGlobal(
      'fetch',
      mockFetch({
        'GET /api/games/DEFENSE/board': { rows: [], you: null },
        'POST /api/games/results': (body: unknown) => {
          posts.push(body as Record<string, unknown>);
          return { id: 'g', unlocked: [] };
        },
      }),
    );
  });
  afterEach(() => {
    cleanup();
    resetCommandLineForTests();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
  const keyboard = () => screen.getByRole('textbox', { name: 'Game keyboard' });
  const type = (text: string) =>
    act(() => {
      const event = { inputType: 'insertText', data: text, cancelable: true, bubbles: true };
      keyboard().dispatchEvent(new InputEvent('beforeinput', event));
    });
  const escape = () => fireEvent.keyDown(keyboard(), { key: 'Escape' });
  const words = () => screen.queryAllByTestId('customer').map((c) => c.getAttribute('data-word')!);
  const hud = (text: string) => screen.getByText(text);

  async function open() {
    renderRoutes([{ path: '/defense', element: <DefensePage /> }], '/defense');
    await wait(0);
    fireEvent.click(screen.getByRole('button', { name: 'Open the shop' }));
    await wait(0);
  }

  it('builds and starts waves from the command line, no pointer needed', async () => {
    renderRoutes(
      [
        {
          path: '/defense',
          element: (
            <WithCommands>
              <DefensePage />
            </WithCommands>
          ),
        },
        { path: '/play', element: <p>Play</p> },
      ],
      '/defense',
    );
    await wait(0);
    await command('start');
    expect(keyboard()).toBeInTheDocument();
    await command('build wasabi 3');
    expect(hud('Coins 10')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Spot 3: wasabi level 1' })).toBeInTheDocument();
    expect(await command('build wasabi 3')).toBe("You can't build wasabi on spot 3.");
    await command('start');
    expect(screen.getByTestId('defense-news')).toHaveTextContent('Wave 1 started.');
    await command('quit');
    expect(screen.getByText('Play')).toBeInTheDocument();
  });

  it('builds by typing a tower name and then a spot number', async () => {
    await open();
    expect(keyboard()).toHaveFocus();
    type('3'); // nothing armed yet
    expect(hud('Coins 40')).toBeInTheDocument();
    type('wasabi');
    expect(screen.getByText(/^wasabi is ready: press 1–6/)).toBeInTheDocument();
    type('3');
    expect(hud('Coins 10')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Spot 3: wasabi level 1' })).toBeInTheDocument();
    expect(screen.queryByText(/is ready: press/)).toBeNull();

    type('wasabi3'); // too poor to raise it
    expect(screen.getByTestId('defense-news')).toHaveTextContent(
      "You can't build wasabi on spot 3.",
    );
    escape();
    expect(screen.queryByText(/is ready: press/)).toBeNull();
  });

  it('starts a wave on "ready", serves customers and pauses with Escape', async () => {
    await open();
    type('ready');
    expect(screen.getByTestId('defense-news')).toHaveTextContent('Wave 1 started.');
    await wait(100);
    const [first] = words();
    expect(first).toBeDefined();
    type(first!);
    expect(words()).not.toContain(first);
    expect(hud(`Coins ${40 + first!.length}`)).toBeInTheDocument();

    await wait(2600);
    escape();
    expect(screen.getByText('Paused')).toBeInTheDocument();
    const waiting = words();
    await wait(60_000);
    type(waiting[0]!);
    expect(words()).toEqual(waiting);
    escape();
    expect(screen.queryByText('Paused')).toBeNull();
  });

  it('pauses a wave while the command line is open, until you resume', async () => {
    await open();
    type('ready');
    await wait(100);
    act(() => void openCommandLine());
    expect(screen.getByText('Paused')).toBeInTheDocument();
    const waiting = words();
    await wait(60_000);
    act(() => closeCommandLine());
    expect(words()).toEqual(waiting);
    expect(screen.getByText('Paused')).toBeInTheDocument();
    escape();
    expect(screen.queryByText('Paused')).toBeNull();
  });

  it('posts one result when the hearts run out, then plays again', async () => {
    await open();
    for (let i = 0; i < 5 && screen.queryByRole('textbox', { name: 'Game keyboard' }); i++) {
      type('ready');
      await wait(90_000);
    }
    expect(screen.getByRole('heading', { name: 'The shop is closed' })).toHaveFocus();
    expect(posts).toHaveLength(1);
    expect(posts[0]).toMatchObject({ game: 'DEFENSE', meta: { served: 0, flawless: false } });
    expect(posts[0]!.durationMs).toBeGreaterThan(10_000);
    fireEvent.click(screen.getByRole('button', { name: 'Play again (Enter)' }));
    await wait(0);
    expect(hud('Hearts 10/10')).toBeInTheDocument();
    expect(posts).toHaveLength(1);
  });
});

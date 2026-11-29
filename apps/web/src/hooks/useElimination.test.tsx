import { act, cleanup, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RaceSnapshot } from '@sushi/shared';
import { RoomPage } from '../routes/RoomPage';
import { setSocketForTests } from '../lib/socket';
import { createFakeSocket } from '../test/fakeSocket';
import { makeRacer } from '../test/fixtures';
import { renderRoutes } from '../test/utils';

const TEXT = 'ab cd';

function snapshot(suddenDeath: boolean, p: Partial<RaceSnapshot> = {}): RaceSnapshot {
  return {
    raceId: 'sd1',
    channelId: 'c1',
    mode: 'PRIVATE',
    roomCode: 'ABC234',
    status: 'RACING',
    rules: { suddenDeath, fog: null, language: null },
    passage: {
      id: 'p',
      text: TEXT,
      title: 'T',
      author: 'A',
      year: 1900,
      kind: 'prose',
      language: null,
    },
    racers: [makeRacer({ racerId: 'g:me', slot: 0 }), makeRacer({ racerId: 'b:1', slot: 1 })],
    maxRacers: 10,
    spectatorCount: 0,
    you: 'g:me',
    youCommitted: 0,
    fillEndsAt: null,
    goAt: Date.now() - 100,
    endsAt: null,
    serverNow: Date.now(),
    ...p,
  };
}

describe('Sudden Death in a race', () => {
  let fake: ReturnType<typeof createFakeSocket>;
  beforeEach(() => {
    fake = createFakeSocket();
    setSocketForTests(fake.socket);
  });
  afterEach(async () => {
    cleanup();
    await new Promise((r) => setTimeout(r, 0));
    setSocketForTests(null);
    localStorage.clear();
    sessionStorage.clear();
  });

  const eliminations = () => fake.emitted.filter((e) => e.event === 'race:eliminate');

  async function open(snap: RaceSnapshot) {
    fake.respond('room:join', () => ({ ok: true, data: snap }));
    renderRoutes([{ path: '/r/:code', element: <RoomPage /> }], '/r/ABC234');
    const input = await screen.findByRole('textbox', { name: 'Type the passage here' });
    await vi.waitFor(() => expect(input).not.toHaveAttribute('readonly'));
    return input;
  }

  it('reports the first wrong key once, locks the input and says how far you got', async () => {
    const input = await open(snapshot(true));
    await userEvent.type(input, 'ab x');
    expect(eliminations()).toHaveLength(1);
    expect(eliminations()[0]!.payload).toEqual({
      raceId: 'sd1',
      progressChars: 3,
      totalKeystrokes: 4,
      correctKeystrokes: 3,
    });
    expect(screen.getByText('Eaten! You made it 60% of the way.')).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: 'Type the passage here' })).toBeNull();

    // the server's confirmation shows the badge and sends nothing more
    act(() =>
      fake.serverEmit(
        'race:state',
        snapshot(true, {
          racers: [
            makeRacer({
              racerId: 'g:me',
              slot: 0,
              status: 'DNF',
              eliminated: true,
              progressChars: 3,
            }),
            makeRacer({ racerId: 'b:1', slot: 1 }),
          ],
        }),
      ),
    );
    expect(screen.getByText('EATEN')).toBeInTheDocument();
    expect(eliminations()).toHaveLength(1);
  });

  it('catches a mistake that arrives together with more characters', async () => {
    const input = await open(snapshot(true));
    const paste = { inputType: 'insertText', data: 'axx', cancelable: true, bubbles: true };
    act(() => void input.dispatchEvent(new InputEvent('beforeinput', paste)));
    expect(eliminations().map((e) => e.payload)).toEqual([
      { raceId: 'sd1', progressChars: 1, totalKeystrokes: 3, correctKeystrokes: 1 },
    ]);
  });

  it('does nothing about mistakes when the rule is off', async () => {
    const input = await open(snapshot(false));
    await userEvent.type(input, 'ax');
    expect(eliminations()).toHaveLength(0);
    expect(input).not.toHaveAttribute('readonly');
  });
});

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act, cleanup, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import type { RaceSnapshot } from '@sushi/shared';
import { setSocketForTests } from '../lib/socket';
import { RacePage } from '../routes/RacePage';
import { createFakeSocket } from '../test/fakeSocket';
import { makeRacer } from '../test/fixtures';
import { renderWithProviders } from '../test/utils';

const TEXT = 'ab cd';

function snapshot(p: Partial<RaceSnapshot> = {}): RaceSnapshot {
  return {
    raceId: 'r1',
    channelId: 'c1',
    mode: 'PUBLIC',
    roomCode: null,
    status: 'WAITING',
    passage: {
      id: 'p',
      text: TEXT,
      title: 'T',
      author: 'A',
      year: 1900,
      kind: 'prose',
      language: null,
    },
    racers: [
      makeRacer({ racerId: 'g:me', slot: 0, status: 'WAITING' }),
      makeRacer({ racerId: 'b:1', slot: 1, isBot: true, status: 'WAITING' }),
    ],
    rules: { suddenDeath: false, fog: null, language: null },
    maxRacers: 5,
    spectatorCount: 0,
    you: 'g:me',
    youCommitted: 0,
    fillEndsAt: Date.now() + 8000,
    goAt: null,
    endsAt: null,
    serverNow: Date.now(),
    ...p,
  };
}

describe('public race session', () => {
  let fake: ReturnType<typeof createFakeSocket>;
  beforeEach(() => {
    fake = createFakeSocket();
    fake.respond('queue:join', () => ({ ok: true, data: snapshot() }));
    fake.respond('race:finish', () => ({
      ok: true,
      data: { place: 1, wpm: 60, accuracy: 100, durationMs: 1000 },
    }));
    setSocketForTests(fake.socket);
  });
  afterEach(async () => {
    // unmount and let the deferred race:leave run before the next test
    cleanup();
    await new Promise((r) => setTimeout(r, 0));
    setSocketForTests(null);
    sessionStorage.clear();
  });

  function renderPage() {
    return renderWithProviders(
      <MemoryRouter>
        <RacePage />
      </MemoryRouter>,
    );
  }

  it('joins, unlocks at GO, sends throttled progress and finishes once', async () => {
    renderPage();
    expect(await screen.findByText('Public race · Waiting for racers…')).toBeInTheDocument();
    expect(fake.emitted.some((e) => e.event === 'queue:join')).toBe(true);

    const racers = snapshot().racers.map((r) => ({ ...r, status: 'RACING' as const }));
    act(() =>
      fake.serverEmit(
        'race:state',
        snapshot({ status: 'RACING', goAt: Date.now() - 10, fillEndsAt: null, racers }),
      ),
    );
    const input = screen.getByRole('textbox', { name: 'Type the passage here' });
    await waitFor(() => expect(input).not.toHaveAttribute('readonly'));

    await userEvent.type(input, 'ab c');
    await waitFor(() => expect(fake.emitted.some((e) => e.event === 'race:progress')).toBe(true));
    const progress = fake.emitted.filter((e) => e.event === 'race:progress');
    for (let i = 1; i < progress.length; i++) {
      expect(progress[i]!.at - progress[i - 1]!.at).toBeGreaterThanOrEqual(90);
    }

    await userEvent.type(input, 'd');
    await waitFor(() =>
      expect(fake.emitted.filter((e) => e.event === 'race:finish')).toHaveLength(1),
    );
    const fin = fake.emitted.find((e) => e.event === 'race:finish')!.payload as {
      totalKeystrokes: number;
    };
    expect(fin.totalKeystrokes).toBe(5);
    expect(await screen.findByText(/1st place · 60 WPM/)).toBeInTheDocument();
  });

  it('resumes a stored race after a reload instead of matchmaking', async () => {
    sessionStorage.setItem(
      'sr.currentRace',
      JSON.stringify({ raceId: 'r1', channelId: 'c1', mode: 'PUBLIC', roomCode: null }),
    );
    sessionStorage.setItem(
      'sr.engine.r1',
      JSON.stringify({ committed: 3, totalKeystrokes: 4, correctKeystrokes: 3 }),
    );
    const racers = snapshot().racers.map((r) => ({ ...r, status: 'RACING' as const }));
    fake.respond('race:resync', () => ({
      ok: true,
      data: snapshot({ status: 'RACING', goAt: Date.now() - 5000, youCommitted: 3, racers }),
    }));
    renderPage();
    const input = await screen.findByRole('textbox', { name: 'Type the passage here' });
    expect(fake.emitted.some((e) => e.event === 'queue:join')).toBe(false);
    await waitFor(() => expect(input).not.toHaveAttribute('readonly'));
    await userEvent.type(input, 'cd'); // "ab " already committed
    await waitFor(() =>
      expect(fake.emitted.filter((e) => e.event === 'race:finish')).toHaveLength(1),
    );
    const fin = fake.emitted.find((e) => e.event === 'race:finish')!.payload as {
      totalKeystrokes: number;
    };
    expect(fin.totalKeystrokes).toBe(6); // 4 restored + 2 typed
  });

  it('"Race again" leaves the old race before joining the next one', async () => {
    const racers = snapshot().racers.map((r) => ({ ...r, status: 'DNF' as const }));
    fake.respond('queue:join', () => ({
      ok: true,
      data: snapshot({ status: 'FINISHED', goAt: Date.now() - 9000, racers }),
    }));
    renderPage();
    await userEvent.click(await screen.findByRole('button', { name: 'Race again' }));
    await waitFor(() => expect(fake.emitted.length).toBeGreaterThanOrEqual(3));
    await new Promise((r) => setTimeout(r, 20));
    expect(fake.emitted.map((e) => e.event)).toEqual(['queue:join', 'race:leave', 'queue:join']);
  });

  it('shows "cancelled" when the server lost the race during a reconnect', async () => {
    renderPage();
    await screen.findByText('Public race · Waiting for racers…');
    act(() => fake.serverEmit('race:state', snapshot({ status: 'RACING', goAt: Date.now() })));
    fake.respond('race:resync', () => ({
      ok: false,
      error: { code: 'RACE_NOT_FOUND', message: 'That race is over.' },
    }));
    act(() => fake.serverEmit('connect', undefined));
    expect(await screen.findByText('Connection lost. The race was cancelled.')).toBeInTheDocument();
  });

  it('keeps the input locked before GO', async () => {
    renderPage();
    act(() =>
      fake.serverEmit('race:state', snapshot({ status: 'COUNTDOWN', goAt: Date.now() + 60000 })),
    );
    const input = await screen.findByRole('textbox', { name: 'Type the passage here' });
    expect(input).toHaveAttribute('readonly');
  });
});

import { afterEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { RaceRules } from '@sushi/shared';
import { makeRacer, makeSnapshot } from '../../test/fixtures';
import { RaceResults } from './RaceResults';

function show(raceId: string, wpm: number, rules?: Partial<RaceRules>) {
  const snapshot = makeSnapshot({
    raceId,
    status: 'FINISHED',
    you: 'g:me',
    racers: [makeRacer({ racerId: 'g:me', slot: 0, status: 'FINISHED', place: 1, wpm })],
    ...(rules ? { rules: { suddenDeath: false, fog: null, language: null, ...rules } } : {}),
  });
  return render(
    <RaceResults
      snapshot={snapshot}
      myResult={{ place: 1, wpm, accuracy: 98, durationMs: 9000 }}
      actions={<button type="button">Race again</button>}
    />,
  );
}

describe('RaceResults personal best (R38)', () => {
  afterEach(() => localStorage.clear());

  it('cheers when a race beats your best, and not before', () => {
    show('r1', 60).unmount();
    expect(screen.queryByText(/New personal best/)).toBeNull();
    show('r2', 71);
    expect(screen.getByRole('status')).toHaveTextContent(
      'New personal best! Your old best was 60 WPM.',
    );
  });

  it('leaves unranked races out', () => {
    show('r1', 60).unmount();
    show('r2', 90, { fog: 'WHITEOUT' }).unmount();
    expect(screen.queryByText(/New personal best/)).toBeNull();
    show('r3', 70);
    expect(screen.getByRole('status')).toHaveTextContent('Your old best was 60 WPM.');
  });
});

import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { ResultsTable } from './ResultsTable';
import { makeRacer } from '../../test/fixtures';

describe('ResultsTable', () => {
  const racers = [
    makeRacer({
      racerId: 'dnf',
      slot: 0,
      displayName: 'Slowpoke',
      status: 'DNF',
      progressChars: 31,
    }),
    makeRacer({
      racerId: 'bot',
      slot: 1,
      displayName: 'Kappa Chan',
      isBot: true,
      status: 'FINISHED',
      place: 2,
      wpm: 44,
      durationMs: 60000,
    }),
    makeRacer({ racerId: 'typing', slot: 2, displayName: 'Still Going', status: 'RACING' }),
    makeRacer({
      racerId: 'me',
      slot: 3,
      displayName: 'Wasabi482',
      status: 'FINISHED',
      place: 1,
      wpm: 64.4,
      accuracy: 97.13,
      durationMs: 41000,
    }),
  ];

  it('orders finished → typing → DNF and formats each row', () => {
    render(<ResultsTable racers={racers} you="me" passageLength={100} />);
    const rows = screen.getAllByRole('row').slice(1);
    expect(rows.map((r) => r.getAttribute('data-testid'))).toEqual([
      'row-me',
      'row-bot',
      'row-typing',
      'row-dnf',
    ]);
    const me = within(screen.getByTestId('row-me'));
    expect(me.getByText('64')).toBeInTheDocument();
    expect(me.getByText('97.1%')).toBeInTheDocument();
    expect(me.getByText('0:41')).toBeInTheDocument();
    expect(within(screen.getByTestId('row-bot')).getByText('—')).toBeInTheDocument();
    expect(within(screen.getByTestId('row-typing')).getByText('typing…')).toBeInTheDocument();
    const dnf = within(screen.getByTestId('row-dnf'));
    expect(dnf.getByText('DNF')).toBeInTheDocument();
    expect(dnf.getByText('(31%)')).toBeInTheDocument();
  });
});

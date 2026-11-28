import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Track } from './Track';
import { sushiX } from './Lane';
import { makeRacer } from '../../test/fixtures';

describe('sushiX', () => {
  it('maps progress to belt position', () => {
    expect(sushiX(0, 556, false)).toBe(0);
    expect(sushiX(50, 556, false)).toBe(250);
    expect(sushiX(100, 556, false)).toBe(500);
    expect(sushiX(100, 556, true)).toBe(528);
  });
});

describe('Track', () => {
  let spy: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    spy = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(556);
  });
  afterEach(() => spy.mockRestore());

  const racers = [
    makeRacer({ racerId: 'g:me', slot: 0, displayName: 'Wasabi482', progressChars: 50 }),
    makeRacer({ racerId: 'b:1', slot: 1, displayName: 'Kappa Chan', isBot: true }),
  ];

  it('positions a racer at 50 % halfway along the belt', () => {
    render(
      <Track
        racers={racers}
        you="g:me"
        status="RACING"
        passageLength={100}
        maxRacers={5}
        showEmptySlots={false}
      />,
    );
    expect(screen.getByTestId('sushi-g:me').style.transform).toBe('translateX(250px)');
  });

  it('labels bots and you, and draws empty slots', () => {
    render(
      <Track
        racers={racers}
        you="g:me"
        status="WAITING"
        passageLength={100}
        maxRacers={5}
        showEmptySlots
      />,
    );
    expect(screen.getAllByText('BOT').length).toBeGreaterThan(0);
    expect(screen.getAllByText('YOU').length).toBeGreaterThan(0);
    expect(screen.getAllByText('· empty slot')).toHaveLength(3);
  });

  it('uses local progress for your own sushi', () => {
    render(
      <Track
        racers={racers}
        you="g:me"
        status="RACING"
        passageLength={100}
        maxRacers={5}
        showEmptySlots={false}
        ownProgressChars={100}
      />,
    );
    expect(screen.getByTestId('sushi-g:me').style.transform).toBe('translateX(500px)');
  });
});

import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { PrefsProvider } from '../../context/PrefsContext';
import { applyTheme } from '../../themes/applyTheme';
import { WORLDS } from '../../themes/worlds';
import { makeRacer } from '../../test/fixtures';
import { Track } from '../race/Track';
import { PARTICLE_COUNT } from './Particles';
import { Scenery } from './Scenery';

describe('scenery', () => {
  afterEach(() => {
    cleanup();
    applyTheme(null);
    localStorage.clear();
    document.documentElement.classList.remove('reduce-motion', 'dark');
  });

  const show = (world: string) => {
    localStorage.setItem('sr.world', world);
    return render(
      <PrefsProvider>
        <Scenery />
      </PrefsProvider>,
    );
  };

  it('shows nothing in classic', () => {
    show('classic');
    expect(screen.queryByTestId('scenery')).toBeNull();
  });

  it.each(WORLDS.map((w) => [w.name, w] as const))(
    '%s draws behind the page, hidden from assistive tech',
    (_, world) => {
      show(world.id);
      const layer = screen.getByTestId('scenery');
      expect(layer).toHaveAttribute('aria-hidden', 'true');
      expect(layer).toHaveClass('pointer-events-none', 'fixed');
      expect(layer.querySelector('svg')!.childElementCount).toBeGreaterThan(0);
      expect(PARTICLE_COUNT[world.particles as keyof typeof PARTICLE_COUNT]).toBeLessThanOrEqual(
        30,
      );
      expect(screen.getAllByTestId('particle')).toHaveLength(
        PARTICLE_COUNT[world.particles as keyof typeof PARTICLE_COUNT],
      );
    },
  );

  it('puts particles in the same places every time', () => {
    const places = () => screen.getAllByTestId('particle').map((p) => p.getAttribute('style'));
    show('deep-sea');
    const first = places();
    cleanup();
    show('deep-sea');
    expect(places()).toEqual(first);
  });

  it('has no particles with reduced motion', () => {
    document.documentElement.classList.add('reduce-motion');
    localStorage.setItem('sr.reduceMotion', '1');
    show('neon-tokyo');
    expect(screen.getByTestId('scenery')).toBeInTheDocument();
    expect(screen.queryByTestId('particle')).toBeNull();
  });
});

describe('near the finish', () => {
  afterEach(cleanup);

  const track = (progressChars: number, status: 'RACING' | 'FINISHED' = 'RACING', own?: number) => (
    <Track
      racers={[makeRacer({ racerId: 'a', slot: 0, progressChars })]}
      you="a"
      status={status}
      passageLength={100}
      maxRacers={1}
      showEmptySlots={false}
      ownProgressChars={own}
    />
  );

  it('marks the track from 80% while racing', () => {
    const { container, rerender } = render(track(79));
    const marked = () => container.querySelector('.race-near-finish');
    expect(marked()).toBeNull();
    rerender(track(80));
    expect(marked()).not.toBeNull();
    rerender(track(10, 'RACING', 85)); // your own typing counts at once
    expect(marked()).not.toBeNull();
    rerender(track(100, 'FINISHED'));
    expect(marked()).toBeNull();
  });
});

import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { PrefsProvider } from '../../context/PrefsContext';
import { applyTheme } from '../../themes/applyTheme';
import { WORLDS } from '../../themes/worlds';
import { makeRacer } from '../../test/fixtures';
import { Track } from '../race/Track';
import { PARTICLE_COUNT } from './Particles';
import { Scenery } from './Scenery';

// scenes load on demand, which takes a while on a busy machine
describe('scenery', { timeout: 15_000 }, () => {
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

  /** the scene's code arrives a moment after the page */
  const drawn = async () => {
    const find = () => screen.getByTestId('scenery').querySelector('svg');
    await waitFor(() => expect(find()?.childElementCount).toBeGreaterThan(0), { timeout: 10_000 });
    return find()!;
  };

  it.each(WORLDS.map((w) => [w.name, w] as const))(
    '%s draws behind the page, hidden from assistive tech',
    async (_, world) => {
      show(world.id);
      const layer = screen.getByTestId('scenery');
      expect(layer).toHaveAttribute('aria-hidden', 'true');
      expect(layer).toHaveClass('pointer-events-none', 'fixed');
      await drawn();
      expect(PARTICLE_COUNT[world.particles as keyof typeof PARTICLE_COUNT]).toBeLessThanOrEqual(
        30,
      );
      expect(screen.getAllByTestId('particle')).toHaveLength(
        PARTICLE_COUNT[world.particles as keyof typeof PARTICLE_COUNT],
      );
    },
  );

  it.each(WORLDS.map((w) => [w.name, w] as const))(
    '%s moves in layers and answers the finish',
    async (_, world) => {
      show(world.id);
      const svg = await drawn();
      const moving = [...svg.querySelectorAll<SVGElement>('[class*="sc-"]')];
      // whatever moves must be stoppable with reduced motion
      expect(moving.every((el) => el.classList.contains('scenery-anim'))).toBe(true);
      const speeds = new Set(moving.map((el) => el.style.animationDuration));
      expect(speeds.size).toBeGreaterThanOrEqual(5);
      expect(svg.querySelector('.scenery-react')).not.toBeNull();
    },
  );

  it.each(WORLDS.map((w) => [w.name, w] as const))(
    '%s has every gradient it uses',
    async (_, w) => {
      show(w.id);
      const svg = await drawn();
      const used = [...svg.innerHTML.matchAll(/url\(#([\w-]+)\)/g)].map((m) => m[1]!);
      expect(used.filter((id) => !svg.querySelector(`[id="${id}"]`))).toEqual([]);
    },
  );

  it('puts particles in the same places every time', async () => {
    const places = () => screen.getAllByTestId('particle').map((p) => p.getAttribute('style'));
    show('deep-sea');
    await drawn();
    const first = places();
    cleanup();
    show('deep-sea');
    await drawn();
    expect(places()).toEqual(first);
  });

  it('has no particles with reduced motion', async () => {
    document.documentElement.classList.add('reduce-motion');
    localStorage.setItem('sr.reduceMotion', '1');
    show('neon-tokyo');
    await drawn();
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

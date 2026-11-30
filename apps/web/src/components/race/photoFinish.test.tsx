import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { contenders, photoFinish, positionAt, zoomedAt, photoData } from '../../lib/photoFinish';
import { photoName, savePhoto } from '../../lib/photoImage';
import { makeRacer, makeSnapshot } from '../../test/fixtures';
import { PhotoFinish } from './PhotoFinish';

const GO = 1_000_000;
const done = (racerId: string, slot: number, durationMs: number) =>
  makeRacer({ racerId, slot, status: 'FINISHED', durationMs, progressChars: 100 });
const over = (gap: number, raceId = 'r1') =>
  makeSnapshot({
    raceId,
    status: 'FINISHED',
    goAt: GO,
    passage: { ...makeSnapshot().passage, text: 'x'.repeat(100) },
    racers: [done('slow', 0, 10_000 + gap), done('fast', 1, 10_000)],
  });

describe('photo finish rules', () => {
  it('needs two finishers within half a second', () => {
    expect(photoFinish(over(500))).toMatchObject({
      first: { racerId: 'fast' },
      second: { racerId: 'slow' },
      gapMs: 500,
    });
    expect(photoFinish(over(501))).toBeNull();
    expect(photoFinish({ ...over(0), status: 'RACING' })).toBeNull();
    expect(photoFinish({ ...over(0), racers: [done('a', 0, 1)] })).toBeNull();
  });

  it('shows four at most, all close to the winner', () => {
    const racers = [0, 100, 200, 300, 400, 900].map((d, i) => done(`r${i}`, i, 5000 + d));
    expect(contenders({ ...over(0), racers }).map((r) => r.racerId)).toEqual([
      'r0',
      'r1',
      'r2',
      'r3',
    ]);
  });

  it('interpolates between ticks and ends on the line', () => {
    const history = [
      { at: GO + 4000, progress: { a: 40 } },
      { at: GO + 8000, progress: { a: 60 } },
      { at: GO + 12_000, progress: { a: 100 } },
    ];
    const at = (ms: number) =>
      positionAt(history, { racerId: 'a', durationMs: 10_000 }, GO, 100, GO + ms);
    expect(at(0)).toBe(0);
    expect(at(2000)).toBe(20);
    expect(at(6000)).toBe(50);
    expect(at(9000)).toBe(80); // towards the finish, not the later tick
    expect(at(10_000)).toBe(100);
    expect(at(11_000)).toBe(100);
    expect(positionAt([], { racerId: 'a', durationMs: 10_000 }, GO, 100, GO + 5000)).toBe(50);
  });

  it('zooms on the last stretch', () => {
    const data = photoData(over(400), [])!;
    const [winner, runnerUp] = zoomedAt(data, GO + 10_000);
    expect(winner).toBe(1);
    expect(runnerUp).toBeGreaterThan(0.5);
    expect(runnerUp).toBeLessThan(1);
  });
});

describe('PhotoFinish', () => {
  beforeEach(() =>
    vi.useFakeTimers({
      toFake: [
        'setTimeout',
        'clearTimeout',
        'requestAnimationFrame',
        'cancelAnimationFrame',
        'performance',
      ],
    }),
  );
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    document.documentElement.classList.remove('reduce-motion');
  });
  const none = () => [];
  const dialog = () => screen.queryByRole('dialog', { name: 'Photo finish' });

  it('replays at quarter speed, then holds the still frame', () => {
    render(<PhotoFinish snapshot={over(120)} ticksOf={none} />);
    expect(dialog()).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Skip' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Watch again' })).toBeDisabled();
    // 2.42 s of race at quarter speed is 9.68 s
    act(() => void vi.advanceTimersByTime(9500));
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
    act(() => void vi.advanceTimersByTime(300));
    expect(screen.getByRole('status')).toHaveTextContent('fast beats slow by 0.12 s');
    fireEvent.click(screen.getByRole('button', { name: 'Watch again' }));
    expect(screen.getByRole('button', { name: 'Skip' })).toBeInTheDocument();
  });

  it('closes on Skip and opens once per round', () => {
    const { rerender } = render(<PhotoFinish snapshot={over(120)} ticksOf={none} />);
    fireEvent.click(screen.getByRole('button', { name: 'Skip' }));
    expect(dialog()).toBeNull();
    rerender(<PhotoFinish snapshot={over(120)} ticksOf={none} />);
    expect(dialog()).toBeNull();
    rerender(<PhotoFinish snapshot={{ ...over(0, 'r2'), status: 'RACING' }} ticksOf={none} />);
    rerender(<PhotoFinish snapshot={over(0, 'r2')} ticksOf={none} />);
    expect(dialog()).toBeInTheDocument();
  });

  it('stays shut for a clear win', () => {
    render(<PhotoFinish snapshot={over(900)} ticksOf={none} />);
    expect(dialog()).toBeNull();
  });

  it('shows only the still frame with reduced motion', () => {
    document.documentElement.classList.add('reduce-motion');
    render(<PhotoFinish snapshot={over(120)} ticksOf={none} />);
    expect(screen.getByRole('status')).toHaveTextContent('by 0.12 s');
    expect(screen.queryByRole('button', { name: 'Watch again' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Close' })).toBeInTheDocument();
  });

  it('draws and downloads the picture', async () => {
    const drawn: string[] = [];
    const sources: string[] = [];
    const ctx = {
      fillRect: () => {},
      fillText: (t: string) => drawn.push(t),
      drawImage: () => drawn.push('sushi'),
    };
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as never);
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/png;base64,');
    let filename = '';
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      filename = this.download;
    });
    vi.stubGlobal(
      'Image',
      class {
        onload: () => void = () => {};
        set src(value: string) {
          sources.push(decodeURIComponent(value));
          queueMicrotask(() => this.onload());
        }
      },
    );
    const { container } = render(<PhotoFinish snapshot={over(120)} ticksOf={none} />);
    const svgs = [...container.querySelectorAll('svg')];
    const now = new Date(2026, 2, 5, 9, 7);
    expect(photoName(now)).toBe('photo-finish-20260305-0907.png');
    await savePhoto(photoData(over(120), [])!, svgs, now);
    expect(filename).toBe('photo-finish-20260305-0907.png');
    expect(drawn).toEqual(
      expect.arrayContaining(['Photo finish', 'T · 2026-03-05', 'fast', '10.00 s', 'by 0.12 s']),
    );
    expect(drawn.filter((d) => d === 'sushi')).toHaveLength(2);
    expect(sources[0]).toContain('data:image/svg+xml');
    expect(sources[0]).not.toContain('var(--sr-plate-inner');
  });
});

import { useEffect, useRef, useState } from 'react';
import { PLATE_RIMS, type RaceSnapshot } from '@sushi/shared';
import { useReducedMotion } from '../../hooks/useMediaQuery';
import {
  gapText,
  PHOTO_SPEED,
  photoData,
  replayWindow,
  zoomedAt,
  type PhotoData,
  type TickSample,
} from '../../lib/photoFinish';
import { savePhoto } from '../../lib/photoImage';
import { Sushi } from '../sushi/Sushi';
import { Button } from '../ui/Button';
import { action } from '../../commands/page';
import { useCommands } from '../../commands/useCommands';
import { Dialog } from '../ui/Dialog';

/** The replay clock: server time, slowed down; null once it has played out. */
function useReplay(data: PhotoData, play: number, still: boolean): number | null {
  const [t, setT] = useState<number | null>(null);
  useEffect(() => {
    if (still) {
      setT(null);
      return;
    }
    const { start, end } = replayWindow(data);
    const began = performance.now();
    let frame = 0;
    const step = () => {
      const now = start + (performance.now() - began) * PHOTO_SPEED;
      if (now >= end) {
        setT(null);
        return;
      }
      setT(now);
      frame = requestAnimationFrame(step);
    };
    step();
    return () => cancelAnimationFrame(frame);
  }, [data, play, still]);
  return t;
}

function Finish({ data, onClose }: { data: PhotoData; onClose: () => void }) {
  const reduced = useReducedMotion();
  const [play, setPlay] = useState(0);
  const [failed, setFailed] = useState(false);
  const lanes = useRef<HTMLUListElement>(null);
  const t = useReplay(data, play, reduced);
  const still = t === null;
  // the still frame is the moment the winner arrives
  const places = zoomedAt(data, t ?? replayWindow(data).photo);
  const [first, second] = data.racers;

  async function save() {
    setFailed(false);
    try {
      await savePhoto(data, [...(lanes.current?.querySelectorAll('svg') ?? [])]);
    } catch {
      setFailed(true);
    }
  }
  useCommands([
    {
      ...action(['save'], 'Save the photo', save),
      args: [{ name: 'what', kind: 'choice', choices: () => [{ value: 'photo' }] }],
    },
  ]);

  return (
    <div className="flex flex-col gap-4">
      <ul ref={lanes} className="relative flex flex-col gap-1">
        {data.racers.map((r, i) => (
          <li key={r.racerId} className="flex flex-col">
            <span className="text-sm font-medium">{r.displayName}</span>
            <span className="relative mr-6 block h-12 rounded-sm bg-surface-2">
              <span
                data-testid={`photo-${r.racerId}`}
                className="absolute top-0 block"
                style={{ left: `calc(${(places[i] ?? 0) * 100}% - ${(places[i] ?? 0) * 64}px)` }}
              >
                <Sushi
                  kind={r.sushi}
                  rim={PLATE_RIMS[r.slot % PLATE_RIMS.length]}
                  cosmetics={r.cosmetics}
                  size={64}
                  decorative
                />
              </span>
              <span
                aria-hidden="true"
                className="absolute top-0 right-0 h-full w-1.5 border-x-2 border-dashed border-text"
              />
            </span>
          </li>
        ))}
      </ul>
      <p className="min-h-6 font-display text-lg font-semibold" role="status">
        {still && first && second
          ? `${first.displayName} beats ${second.displayName} ${gapText(data.gapMs)}`
          : ''}
      </p>
      {failed && (
        <p role="alert" className="text-sm text-error">
          Couldn&apos;t save the photo.
        </p>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        {!reduced && (
          <Button variant="secondary" disabled={!still} onClick={() => setPlay((p) => p + 1)}>
            Watch again
          </Button>
        )}
        <Button variant="secondary" onClick={() => void save()}>
          Save photo
        </Button>
        <Button onClick={onClose}>{still ? 'Close' : 'Skip'}</Button>
      </div>
    </div>
  );
}

/** Opens by itself, once per round, when the top two finish close together. */
export function PhotoFinish({
  snapshot,
  ticksOf,
}: {
  snapshot: RaceSnapshot;
  ticksOf: (raceId: string) => TickSample[];
}) {
  const [data, setData] = useState<PhotoData | null>(null);
  /** this round's photo, to open again after it was closed */
  const [taken, setTaken] = useState<PhotoData | null>(null);
  const shown = useRef<string | null>(null);
  useCommands(taken && !data ? [action(['photo'], 'The photo finish', () => setData(taken))] : []);

  useEffect(() => {
    if (snapshot.status !== 'FINISHED') {
      setData(null); // a new round has begun
      setTaken(null);
      return;
    }
    if (shown.current === snapshot.raceId) return;
    const found = photoData(snapshot, ticksOf(snapshot.raceId));
    if (!found) return;
    shown.current = snapshot.raceId;
    setData(found);
    setTaken(found);
  }, [snapshot, ticksOf]);

  if (!data) return null;
  return (
    <Dialog open onClose={() => setData(null)} title="Photo finish">
      <Finish data={data} onClose={() => setData(null)} />
    </Dialog>
  );
}

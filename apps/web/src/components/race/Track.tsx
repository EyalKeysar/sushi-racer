import { progressPct, type RacerDTO, type RaceStatus } from '@sushi/shared';
import { useElementWidth } from '../../hooks/useElementWidth';
import { ChefCounter } from './ChefCounter';
import { LaneBelt, LaneLabel, LaneStat } from './Lane';

/** from here on the scenery reacts */
const NEAR_FINISH_PCT = 80;

export interface TrackProps {
  racers: RacerDTO[];
  you: string | null;
  status: RaceStatus;
  passageLength: number;
  maxRacers: number;
  showEmptySlots: boolean;
  /** local engine progress for your own sushi (instant feedback) */
  ownProgressChars?: number;
  /** true while your own typing input is in an error state */
  ownError?: boolean;
  /** your current clean-word streak */
  ownStreak?: number;
  /** increments on every committed word */
  ownWordPulse?: number;
  /** increments on every typo start */
  ownErrorPulse?: number;
  /** extra content over the track (countdown overlay) */
  overlay?: React.ReactNode;
  /** racerId → an emote to show above that sushi */
  bubbles?: Record<string, string>;
  /** shows a remove button on bot lanes (private room host) */
  onRemoveBot?: (racerId: string) => void;
}

/**
 * DESIGN §6.1 – lanes of conveyor belts ending at the chef's counter.
 * Grid columns: label | belt | counter (spans all rows) | wpm (md+).
 */
export function Track({
  racers,
  you,
  status,
  passageLength,
  maxRacers,
  showEmptySlots,
  ownProgressChars,
  ownError,
  ownStreak,
  ownWordPulse,
  ownErrorPulse,
  overlay,
  onRemoveBot,
  bubbles,
}: TrackProps) {
  const [measureRef, beltWidth] = useElementWidth<HTMLDivElement>();
  const sorted = [...racers].sort((a, b) => a.slot - b.slot);
  const empty = showEmptySlots ? Math.max(0, maxRacers - sorted.length) : 0;
  const rows = Math.max(1, sorted.length + empty);
  const progressOf = (r: RacerDTO) =>
    r.racerId === you && ownProgressChars !== undefined ? ownProgressChars : r.progressChars;
  const nearFinish =
    status === 'RACING' &&
    sorted.some((r) => progressPct(progressOf(r), passageLength) >= NEAR_FINISH_PCT);
  const anyFinished = sorted.some((r) => r.status === 'FINISHED');

  return (
    <div
      className={`relative rounded-lg border border-border bg-surface p-3 shadow-card ${
        nearFinish ? 'race-near-finish' : ''
      }`}
    >
      <div
        className="grid grid-cols-[6rem_1fr_3rem] gap-y-2 md:grid-cols-[10rem_1fr_4.5rem_3rem]"
        style={{ gridTemplateRows: `repeat(${rows}, 3.5rem)` }}
      >
        <div ref={measureRef} className="h-0 self-start" style={{ gridColumn: 2, gridRow: 1 }} />
        <div style={{ gridColumn: 3, gridRow: `1 / span ${rows}` }}>
          <ChefCounter celebrating={anyFinished} />
        </div>

        {sorted.map((r, i) => {
          const row = i + 1;
          const isYou = r.racerId === you;
          return [
            <div key={`${r.racerId}-l`} style={{ gridColumn: 1, gridRow: row }}>
              <LaneLabel
                racer={r}
                isYou={isYou}
                onRemove={onRemoveBot ? () => onRemoveBot(r.racerId) : undefined}
              />
            </div>,
            <div key={`${r.racerId}-b`} style={{ gridColumn: 2, gridRow: row }}>
              <LaneBelt
                racer={r}
                isYou={isYou}
                status={status}
                passageLength={passageLength}
                beltWidth={beltWidth}
                progressChars={progressOf(r)}
                bubble={bubbles?.[r.racerId]}
                ownError={isYou ? ownError : undefined}
                ownStreak={isYou ? ownStreak : undefined}
                ownWordPulse={isYou ? ownWordPulse : undefined}
                ownErrorPulse={isYou ? ownErrorPulse : undefined}
              />
            </div>,
            <div
              key={`${r.racerId}-s`}
              className="hidden md:block"
              style={{ gridColumn: 4, gridRow: row }}
            >
              <LaneStat racer={r} />
            </div>,
          ];
        })}

        {Array.from({ length: empty }, (_, k) => {
          const row = sorted.length + k + 1;
          return [
            <div
              key={`e${k}-l`}
              className="flex h-14 items-center text-sm text-muted"
              style={{ gridColumn: 1, gridRow: row }}
            >
              · empty slot
            </div>,
            <div
              key={`e${k}-b`}
              className="flex h-14 items-center"
              style={{ gridColumn: 2, gridRow: row }}
            >
              <div className="h-9 w-full rounded-[6px] border-2 border-dashed border-border" />
            </div>,
          ];
        })}
      </div>
      {overlay}
    </div>
  );
}

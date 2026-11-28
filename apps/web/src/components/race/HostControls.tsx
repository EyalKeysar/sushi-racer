import { PRIVATE_MIN_TO_START } from '@sushi/shared';
import { Button } from '../ui/Button';

export interface HostControlsProps {
  racerCount: number;
  maxRacers: number;
  isHost: boolean;
  onAddBot: () => void;
  onStart: () => void;
}

/** DESIGN §4.7 – racer count, plus Add bot / Start race for the host. */
export function HostControls({
  racerCount,
  maxRacers,
  isHost,
  onAddBot,
  onStart,
}: HostControlsProps) {
  const tooFew = racerCount < PRIVATE_MIN_TO_START;
  return (
    <div className="flex flex-wrap items-center gap-3">
      <h2 className="mr-auto font-display text-xl font-semibold">
        Racers ({racerCount}/{maxRacers})
      </h2>
      {isHost && (
        <>
          <Button variant="secondary" onClick={onAddBot} disabled={racerCount >= maxRacers}>
            Add bot
          </Button>
          <Button
            onClick={onStart}
            disabled={tooFew}
            title={tooFew ? `Need at least ${PRIVATE_MIN_TO_START} racers` : undefined}
          >
            Start race
          </Button>
        </>
      )}
    </div>
  );
}

import { useId, type CSSProperties, type ReactNode } from 'react';
import { ENDLESS_MAX_GAP, ENDLESS_START_WPM, type Loadout, type SushiKind } from '@sushi/shared';
import { useReducedMotion } from '../../hooks/useMediaQuery';
import type { SushiMood } from '../sushi/parts';
import { Sushi } from '../sushi/Sushi';

const SUSHI_W = 56;
const STICKS_W = 56;
/** the belt's slat animation at the starting speed */
const BELT_SECONDS = 2.4;

function Chopsticks({ moving, danger }: { moving: boolean; danger: boolean }) {
  const chompStyle = { '--chomp-dur': danger ? '360ms' : '720ms' } as CSSProperties;
  return (
    <svg width={STICKS_W} height="56" viewBox="0 0 56 56" aria-hidden="true">
      <path
        className={moving ? 'chopstick-top' : undefined}
        style={chompStyle}
        d="M0 6 L54 24 L53 28 L0 18 Z"
        fill="var(--sr-wood)"
      />
      <path
        className={moving ? 'chopstick-bottom' : undefined}
        style={chompStyle}
        d="M0 50 L54 32 L53 28 L0 38 Z"
        fill="var(--sr-wood-dark)"
      />
    </svg>
  );
}

export interface EndlessBeltProps {
  /** characters between you and the chopsticks */
  gap: number;
  /** the chopsticks' speed now */
  wpm: number;
  sushi: SushiKind;
  cosmetics?: Loadout;
  moving: boolean;
  /** countdown or pause notice */
  overlay?: ReactNode;
}

/** The chopsticks on the left, your sushi ahead of them. Reduced motion shows a meter instead. */
export function EndlessBelt({ gap, wpm, sushi, cosmetics, moving, overlay }: EndlessBeltProps) {
  const reduced = useReducedMotion();
  const meterId = useId();
  const lead = Math.min(ENDLESS_MAX_GAP, Math.max(0, gap));
  const danger = lead < ENDLESS_MAX_GAP * 0.3;
  const cruising = lead > ENDLESS_MAX_GAP * 0.72;
  const mood: SushiMood = !moving ? 'idle' : danger ? 'wince' : cruising ? 'hype' : 'focused';

  return (
    <div className="relative rounded-lg border border-border bg-surface p-3 shadow-card">
      {reduced ? (
        <div className="flex min-h-14 flex-wrap items-center gap-3 text-sm font-medium">
          <label htmlFor={meterId}>Lead over the chopsticks</label>
          <meter
            id={meterId}
            className="h-4 flex-1"
            min={0}
            max={ENDLESS_MAX_GAP}
            low={20}
            optimum={ENDLESS_MAX_GAP}
            value={lead}
          />
          <span className="tabular-nums">{Math.round(lead)} characters</span>
        </div>
      ) : (
        <div className="relative h-14" aria-hidden="true">
          <div
            className={`belt absolute inset-x-0 top-[10px] h-9 rounded-[6px] border-y-[3px] border-belt-edge bg-belt ${
              moving ? 'belt-move' : ''
            }`}
            style={{ animationDuration: `${(BELT_SECONDS * ENDLESS_START_WPM) / wpm}s` }}
          />
          <div className="absolute top-0 left-0 z-10">
            <Chopsticks moving={moving} danger={danger} />
          </div>
          <div
            data-testid="endless-sushi"
            className="absolute top-[2px] z-20 transition-[left] duration-100 ease-linear"
            style={{
              left: `calc(${STICKS_W}px + (100% - ${STICKS_W + SUSHI_W}px) * ${
                lead / ENDLESS_MAX_GAP
              })`,
            }}
          >
            <div className={moving ? (cruising ? 'sushi-turbo' : 'sushi-race') : 'sushi-idle'}>
              <Sushi kind={sushi} cosmetics={cosmetics} mood={mood} size={SUSHI_W} decorative />
            </div>
          </div>
        </div>
      )}
      {overlay}
    </div>
  );
}

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import {
  BELT_COLORS,
  PLATE_RIMS,
  progressPct,
  type RacerDTO,
  type RaceStatus,
} from '@sushi/shared';
import type { SushiMood } from '../sushi/parts';
import { Sushi } from '../sushi/Sushi';
import { TrailArt } from '../sushi/TrailArt';
import { burstSparks, wordNudge } from './confetti';
import { SpeechBubble } from './SpeechBubble';
import { Badge, PlaceBadge } from '../ui/Badge';

export const SUSHI_W = 56;
const HYPE_WPM = 65;
const HYPE_STREAK = 5;

export interface LaneBeltProps {
  racer: RacerDTO;
  isYou: boolean;
  status: RaceStatus;
  passageLength: number;
  beltWidth: number;
  /** own sushi uses local engine progress (instant) */
  progressChars: number;
  /** an emote to show above the sushi */
  bubble?: string;
  /** true while your own typing input is in an error state */
  ownError?: boolean;
  /** your current clean-word streak */
  ownStreak?: number;
  /** increments on every committed word */
  ownWordPulse?: number;
  /** increments on every typo start */
  ownErrorPulse?: number;
}

export function beltAnimationClass(status: RaceStatus): string {
  if (status === 'RACING') return 'belt-move belt-fast';
  if (status === 'WAITING' || status === 'COUNTDOWN') return 'belt-move belt-slow';
  return '';
}

/** x position of the sushi on the belt (DESIGN §6.2). */
export function sushiX(pct: number, beltWidth: number, finished: boolean): number {
  if (beltWidth <= 0) return 0;
  if (finished) return beltWidth - SUSHI_W / 2;
  return (Math.min(100, Math.max(0, pct)) / 100) * (beltWidth - SUSHI_W);
}

function SpeedLines() {
  return (
    <svg
      viewBox="0 0 24 28"
      width={22}
      height={26}
      aria-hidden="true"
      className="sushi-trail pointer-events-none absolute top-2 right-[calc(100%-4px)]"
    >
      {[
        { y: 6, w: 14, delay: '0s' },
        { y: 14, w: 18, delay: '0.16s' },
        { y: 22, w: 12, delay: '0.32s' },
      ].map((line) => (
        <line
          key={line.y}
          x1={22}
          y1={line.y}
          x2={22 - line.w}
          y2={line.y}
          stroke="var(--sr-primary)"
          strokeWidth={2}
          strokeLinecap="round"
          className="speed-line"
          style={{ '--line-delay': line.delay } as CSSProperties}
        />
      ))}
    </svg>
  );
}

export function LaneBelt({
  racer,
  isYou,
  status,
  passageLength,
  beltWidth,
  progressChars,
  bubble,
  ownError = false,
  ownStreak = 0,
  ownWordPulse = 0,
  ownErrorPulse = 0,
}: LaneBeltProps) {
  const laneRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const [stumbling, setStumbling] = useState(false);

  const finished = racer.status === 'FINISHED';
  const pct = progressPct(progressChars, passageLength);
  const x = sushiX(pct, beltWidth, finished);
  const racing = racer.status === 'RACING' && status === 'RACING';
  const isHot = racing && ((isYou && ownStreak >= HYPE_STREAK) || racer.wpm >= HYPE_WPM);
  const transition = finished
    ? 'transform 400ms var(--ease-spring)'
    : `transform ${isYou ? 80 : 200}ms linear`;
  const rim = PLATE_RIMS[racer.slot % PLATE_RIMS.length] ?? PLATE_RIMS[0];
  const { belt, trail } = racer.cosmetics ?? {};
  const faded = !racer.connected
    ? 'opacity-45 grayscale'
    : racer.status === 'DNF'
      ? 'opacity-60'
      : '';

  // Trigger a crisp forward nudge + tiny spark burst behind your sushi on each committed word
  const prevWordPulse = useRef(ownWordPulse);
  useEffect(() => {
    if (!isYou || ownWordPulse === prevWordPulse.current) return;
    prevWordPulse.current = ownWordPulse;
    if (ownWordPulse === 0 || !racing) return;
    if (bodyRef.current) wordNudge(bodyRef.current);
    if (laneRef.current) burstSparks(laneRef.current, x + 6, 26, ownStreak >= HYPE_STREAK);
  }, [isYou, ownWordPulse, ownStreak, racing, x]);

  // Trigger brief stumble wobble on typo
  const prevErrorPulse = useRef(ownErrorPulse);
  useEffect(() => {
    if (!isYou || ownErrorPulse === prevErrorPulse.current) return;
    prevErrorPulse.current = ownErrorPulse;
    if (ownErrorPulse > 0) setStumbling(true);
  }, [isYou, ownErrorPulse]);

  const mood: SushiMood = !racer.connected
    ? 'sleep'
    : racer.status === 'DNF'
      ? 'dizzy'
      : finished
        ? 'celebrate'
        : isYou && ownError
          ? 'wince'
          : isHot
            ? 'hype'
            : racing
              ? 'focused'
              : 'idle';

  const motionClass = !racer.connected
    ? ''
    : stumbling
      ? 'sushi-stumble'
      : finished
        ? 'sushi-celebrate'
        : isHot
          ? 'sushi-turbo'
          : racing
            ? 'sushi-race'
            : status === 'COUNTDOWN'
              ? 'sushi-ready'
              : status === 'WAITING'
                ? 'sushi-idle'
                : '';

  return (
    <div ref={laneRef} className={`relative h-14 ${isYou ? 'rounded-md bg-surface-2' : ''}`}>
      <div
        className={`belt absolute inset-x-0 top-[10px] h-9 rounded-[6px] border-y-[3px] border-belt-edge bg-belt ${beltAnimationClass(status)}`}
        // an unlocked belt recolours your lane and keeps the slats
        style={belt ? { backgroundColor: BELT_COLORS[belt] } : undefined}
      />
      <div
        data-testid={`sushi-${racer.racerId}`}
        className="absolute top-[2px] left-0 z-10"
        style={{ transform: `translateX(${x}px)`, transition }}
      >
        {bubble && <SpeechBubble emoteId={bubble} />}
        <div
          ref={bodyRef}
          onAnimationEnd={() => setStumbling(false)}
          className={`relative ${motionClass} ${faded}`}
        >
          {isYou && (
            <div
              aria-hidden="true"
              className="absolute -top-2 left-1/2 h-0 w-0 -translate-x-1/2 border-x-4 border-t-[6px] border-x-transparent border-t-primary"
            />
          )}
          {racing && trail ? (
            <TrailArt kind={trail} className="absolute top-1 right-[calc(100%-6px)]" />
          ) : isHot ? (
            <SpeedLines />
          ) : null}
          <Sushi
            kind={racer.sushi}
            rim={rim}
            cosmetics={racer.cosmetics}
            mood={mood}
            size={SUSHI_W}
            decorative
          />
          {finished && racer.place !== null && (
            <div className="place-pop absolute -top-3 -right-2">
              <PlaceBadge place={racer.place} />
            </div>
          )}
          {!racer.connected && (
            <span className="sushi-zzz absolute -top-2 -right-3 text-xs text-muted">zzz</span>
          )}
          {racer.status === 'DNF' && (
            <div className="absolute -top-3 -right-4">
              <Badge variant={racer.eliminated ? 'eaten' : 'dnf'} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function LaneLabel({
  racer,
  isYou,
  onRemove,
}: {
  racer: RacerDTO;
  isYou: boolean;
  /** private room host: remove this bot */
  onRemove?: () => void;
}) {
  const rim = PLATE_RIMS[racer.slot % PLATE_RIMS.length] ?? PLATE_RIMS[0];
  const hasBadge = isYou || racer.isBot || racer.isHost;
  return (
    <div className="flex h-14 min-w-0 items-center gap-2 pr-2">
      <Sushi kind={racer.sushi} rim={rim} cosmetics={racer.cosmetics} size={20} decorative />
      <div className="flex min-w-0 flex-1 items-center gap-2 md:flex-col md:items-start md:gap-0.5">
        <span className={`max-w-full truncate text-sm ${isYou ? 'font-semibold' : ''}`}>
          {racer.displayName}
        </span>
        {hasBadge && (
          <span className="hidden gap-1 md:flex">
            {isYou && <Badge variant="you" />}
            {racer.isBot && <Badge variant="bot" />}
            {racer.isHost && <Badge variant="host" />}
          </span>
        )}
        <span className="flex shrink-0 md:hidden">
          {(isYou || racer.isBot) && (
            <span
              className={`h-1.5 w-1.5 rounded-full ${isYou ? 'bg-primary' : 'bg-muted'}`}
              role="img"
              aria-label={isYou ? 'You' : 'Bot'}
            />
          )}
        </span>
      </div>
      {onRemove && racer.isBot && (
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove bot ${racer.displayName}`}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-lg leading-none text-link hover:bg-surface-2"
        >
          ×
        </button>
      )}
    </div>
  );
}

export function LaneStat({ racer }: { racer: RacerDTO }) {
  return (
    <div className="flex h-14 items-center justify-end text-sm text-muted tabular-nums">
      {racer.status === 'FINISHED' && racer.place !== null ? (
        <span className="flex flex-col items-end leading-tight">
          <span className="font-semibold text-text">{Math.round(racer.wpm)}</span>
          <span className="text-xs">WPM</span>
        </span>
      ) : (
        Math.round(racer.wpm)
      )}
    </div>
  );
}

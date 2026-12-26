import { useEffect, useRef, type ReactNode } from 'react';
import {
  makeRacer,
  type FogLevel,
  type RacerDTO,
  type RacerStatus,
  type RaceStatus,
  type TextKind,
} from '@sushi/shared';
import { useCountdown } from '../../hooks/useCountdown';
import { useElapsed } from '../../hooks/useElapsed';
import type { SoloPhase, SoloRun } from '../../hooks/useSoloRun';
import { useTypingStreak } from '../../hooks/useTypingStreak';
import { burstConfetti, hop } from '../race/confetti';
import { CountdownOverlay } from '../race/CountdownOverlay';
import { Track } from '../race/Track';
import { TypingPanel } from '../race/TypingPanel';
import { Card } from '../ui/Card';
import { PausedOverlay } from '../ui/PausedOverlay';

export interface SoloStageProps {
  run: SoloRun;
  racer: Pick<RacerDTO, 'displayName' | 'sushi' | 'cosmetics'> & {
    /** show a failed run as eaten rather than DNF */
    eliminated?: boolean;
  };
  placeholder?: string;
  /** Fog of Rice level, if the run uses it */
  fog?: FogLevel | null;
  kind?: TextKind;
  /** replaces the input once the text is typed */
  finishedSlot?: ReactNode;
  /** shown between the belt and the typing card (results, messages) */
  between?: ReactNode;
  /** a second belt: a pacer this far along the text */
  pacerChars?: number;
}

const RACER_STATUS: Record<SoloPhase, RacerStatus> = {
  idle: 'WAITING',
  countdown: 'WAITING',
  racing: 'RACING',
  paused: 'RACING',
  finished: 'FINISHED',
  failed: 'DNF',
};

const TRACK_STATUS: Record<SoloPhase, RaceStatus> = {
  idle: 'COUNTDOWN',
  countdown: 'COUNTDOWN',
  racing: 'RACING',
  paused: 'RACING',
  finished: 'FINISHED',
  failed: 'FINISHED',
};

/** A solo run on one belt: the track with its countdown, then the typing card. */
export function SoloStage(props: SoloStageProps) {
  const { run, racer, placeholder, fog, kind, finishedSlot, between, pacerChars } = props;
  const inputRef = useRef<HTMLInputElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const msLeft = useCountdown(run.phase === 'countdown' ? run.goAt : null);
  const elapsed = useElapsed(run.perfGo, run.phase === 'racing');
  const { engine, result } = run;
  const streak = useTypingStreak(engine.state);

  // focus the input at GO
  useEffect(() => {
    if (run.phase === 'racing') inputRef.current?.focus();
  }, [run.phase]);

  // celebratory hop + confetti on finishing a solo run
  useEffect(() => {
    if (run.phase !== 'finished') return;
    const t = setTimeout(() => {
      const wrap = trackRef.current;
      const sushi = wrap?.querySelector<HTMLElement>('[data-testid="sushi-me"]');
      if (!wrap || !sushi) return;
      const inner = sushi.firstElementChild as HTMLElement | null;
      if (inner) hop(inner);
      const a = sushi.getBoundingClientRect();
      const b = wrap.getBoundingClientRect();
      burstConfetti(wrap, a.left - b.left + a.width / 2, a.top - b.top + a.height / 2);
    }, 350);
    return () => clearTimeout(t);
  }, [run.phase]);

  const me = makeRacer({
    racerId: 'me',
    displayName: racer.displayName,
    sushi: racer.sushi,
    cosmetics: racer.cosmetics,
    status: RACER_STATUS[run.phase],
    progressChars: engine.progressChars,
    wpm: result?.wpm ?? 0,
    eliminated: run.phase === 'failed' && racer.eliminated === true,
  });

  const pacer =
    pacerChars === undefined
      ? null
      : makeRacer({
          racerId: 'pacer',
          displayName: 'Pacer',
          sushi: 'tuna-maki',
          slot: 1,
          isBot: true,
          status: pacerChars >= engine.state.text.length ? 'FINISHED' : RACER_STATUS[run.phase],
          progressChars: Math.floor(pacerChars),
        });

  return (
    <>
      <div ref={trackRef} className="relative">
        <Track
          racers={pacer ? [me, pacer] : [me]}
          you="me"
          status={TRACK_STATUS[run.phase]}
          passageLength={engine.state.text.length}
          maxRacers={pacer ? 2 : 1}
          showEmptySlots={false}
          ownProgressChars={engine.progressChars}
          ownError={run.phase === 'racing' ? engine.hasError : false}
          ownStreak={run.phase === 'racing' ? streak.streak : 0}
          ownWordPulse={run.phase === 'racing' ? streak.wordPulse : 0}
          ownErrorPulse={run.phase === 'racing' ? streak.errorPulse : 0}
          overlay={run.phase === 'countdown' ? <CountdownOverlay msLeft={msLeft} /> : null}
        />
      </div>

      {between}

      <Card className="relative">
        <TypingPanel
          ref={inputRef}
          engine={engine}
          locked={run.phase !== 'racing'}
          elapsedMs={run.phase === 'finished' ? (result?.durationMs ?? 0) : elapsed}
          placeholder={placeholder}
          kind={kind}
          finishedSlot={finishedSlot}
          fog={
            fog && ['countdown', 'racing', 'paused'].includes(run.phase)
              ? { level: fog, msSinceGo: run.perfGo === null ? null : elapsed }
              : undefined
          }
        />
        {run.phase === 'paused' && <PausedOverlay />}
      </Card>
    </>
  );
}

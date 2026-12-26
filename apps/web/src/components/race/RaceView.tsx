import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { progressPct, type RaceSnapshot } from '@sushi/shared';
import type { RaceSession } from '../../hooks/useRaceSession';
import { useCountdown } from '../../hooks/useCountdown';
import { useElapsed } from '../../hooks/useElapsed';
import { useTypingStreak } from '../../hooks/useTypingStreak';
import { toLocalTime } from '../../lib/clock';
import { formatDuration, ordinal } from '../../lib/format';
import { ConnectionBanner } from '../layout/ConnectionBanner';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Dialog } from '../ui/Dialog';
import { useToast } from '../ui/Toast';
import { burstConfetti, hop } from './confetti';
import { CountdownOverlay } from './CountdownOverlay';
import { RaceEmotes, useMutedEmotes } from './RaceEmotes';
import { PassageView } from './PassageView';
import { PhotoFinish } from './PhotoFinish';
import { RaceResults } from './RaceResults';
import { RaceStatusDetails } from './RaceStatusDetails';
import { SignupPrompt } from './SignupPrompt';
import { Track } from './Track';
import { TypingPanel } from './TypingPanel';
import { keysTaken } from '../../lib/keyboard';
import { useCommandLineNote } from '../../commands/commandLineStore';
import { action } from '../../commands/page';
import { useCommands } from '../../commands/useCommands';

export interface RaceViewProps {
  session: RaceSession;
  snapshot: RaceSnapshot;
  title: string;
  /** notice above the status line (spectator devices) */
  banner?: ReactNode;
  /** shown in place of the timer while WAITING */
  waitingTimer?: ReactNode;
  /** lobby content above the track (private rooms: invite + host controls) */
  aboveTrack?: ReactNode;
  /** shown under the track while WAITING */
  waitingNote?: ReactNode;
  /** number of lanes to draw while WAITING (empty ones dashed) */
  lobbyLanes: number;
  resultActions: ReactNode;
  /** the results' "go again", for the command line; absent when you cannot */
  onAgain?: () => void;
  onRemoveBot?: (racerId: string) => void;
}

export const RACE_GOES_ON = 'The race is still going.';

/** DESIGN §4.2–4.5 – the race screen shared by public races and private rooms. */
export function RaceView({
  session,
  snapshot: snap,
  title,
  banner,
  waitingTimer,
  aboveTrack,
  waitingNote,
  lobbyLanes,
  resultActions,
  onAgain,
  onRemoveBot,
}: RaceViewProps) {
  const { state, engine, perfGo, canType, leave } = session;
  const navigate = useNavigate();
  const toast = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [focused, setFocused] = useState(true);
  const [muted, setMuted] = useMutedEmotes();

  const status = snap.status;
  const me = snap.racers.find((r) => r.racerId === snap.you);
  const goLeft = useCountdown(status === 'COUNTDOWN' && snap.goAt ? toLocalTime(snap.goAt) : null);
  const elapsed = useElapsed(perfGo, status === 'RACING');
  // others share the clock, so the command line cannot stop it
  useCommandLineNote(RACE_GOES_ON, status === 'COUNTDOWN' || status === 'RACING');
  const streak = useTypingStreak(engine.state);
  const finishedMs = state.myResult?.durationMs ?? null;
  const eaten = session.eliminated || !!me?.eliminated;
  const midRace =
    status === 'RACING' && !!me && !engine.state.finished && me.status === 'RACING' && !eaten;
  const reached = Math.max(me?.progressChars ?? 0, engine.progressChars);
  const eatenPct = Math.floor(progressPct(reached, snap.passage.text.length));

  useCommands([
    action(['leave'], 'Leave this race', () => doLeave(), {
      confirm: () => (midRace ? "Leave this race? You'll be marked DNF. Type y to confirm." : null),
    }),
    ...(status === 'FINISHED' && onAgain ? [action(['again'], 'Race again', onAgain)] : []),
  ]);

  useEffect(() => {
    if (canType) inputRef.current?.focus();
  }, [canType]);

  // any key refocuses the input while racing (DESIGN §4.4 unfocused state)
  useEffect(() => {
    if (!canType || focused) return;
    const onKey = () => {
      if (!keysTaken()) inputRef.current?.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [canType, focused]);

  // DESIGN §6.7 – hop + confetti for a top-3 finish
  const myPlace = state.myResult?.place ?? null;
  const you = snap.you;
  useEffect(() => {
    if (myPlace === null || !you) return;
    const t = setTimeout(() => {
      const wrap = trackRef.current;
      const sushi = wrap?.querySelector<HTMLElement>(`[data-testid="sushi-${you}"]`);
      if (!wrap || !sushi) return;
      const inner = sushi.firstElementChild as HTMLElement | null;
      if (inner) hop(inner);
      if (myPlace <= 3) {
        const a = sushi.getBoundingClientRect();
        const b = wrap.getBoundingClientRect();
        burstConfetti(wrap, a.left - b.left + a.width / 2, a.top - b.top + a.height / 2);
      }
    }, 400);
    return () => clearTimeout(t);
  }, [myPlace, you]);

  async function doLeave() {
    setConfirmLeave(false);
    try {
      await leave();
    } catch {
      toast.show("Couldn't leave cleanly.");
    }
    void navigate('/');
  }

  return (
    <div className="flex flex-col gap-6">
      <ConnectionBanner />
      {banner}
      <div className="flex flex-wrap items-center gap-4">
        <h1 tabIndex={-1} className="font-display text-[1.75rem] leading-9 font-semibold">
          {title}
        </h1>
        <span className="ml-auto font-mono text-lg tabular-nums">
          {status === 'WAITING'
            ? waitingTimer
            : status === 'RACING' || status === 'FINISHED'
              ? formatDuration(finishedMs ?? elapsed)
              : ''}
        </span>
        {midRace ? (
          <Button variant="secondary" onClick={() => setConfirmLeave(true)}>
            Leave race
          </Button>
        ) : status !== 'FINISHED' ? (
          <Button variant="secondary" onClick={() => void doLeave()}>
            Leave
          </Button>
        ) : null}
      </div>

      {status === 'WAITING' && aboveTrack}

      <div ref={trackRef} className="relative">
        <Track
          racers={snap.racers}
          you={snap.you}
          status={status}
          passageLength={snap.passage.text.length}
          maxRacers={lobbyLanes}
          showEmptySlots={status === 'WAITING'}
          ownProgressChars={
            me && (canType || engine.state.finished) ? engine.progressChars : undefined
          }
          ownError={me && canType ? engine.hasError : false}
          ownStreak={me && canType ? streak.streak : 0}
          ownWordPulse={me && canType ? streak.wordPulse : 0}
          ownErrorPulse={me && canType ? streak.errorPulse : 0}
          onRemoveBot={status === 'WAITING' ? onRemoveBot : undefined}
          bubbles={muted ? undefined : session.emotes.bubbles}
          overlay={status === 'COUNTDOWN' ? <CountdownOverlay msLeft={goLeft} /> : null}
        />
      </div>
      <RaceEmotes
        seated={!!snap.you}
        over={status === 'FINISHED'}
        names={Object.fromEntries(snap.racers.map((r) => [r.racerId, r.displayName]))}
        emotes={session.emotes}
        muted={muted}
        onMuted={setMuted}
      />
      {snap.spectatorCount > 0 && (
        <p className="text-sm text-muted">Watching: {snap.spectatorCount}</p>
      )}
      <RaceStatusDetails racers={snap.racers} passageLength={snap.passage.text.length} />

      {(status === 'FINISHED' || state.myResult) && (
        <>
          <RaceResults snapshot={snap} myResult={state.myResult} actions={resultActions} />
          {me && <SignupPrompt />}
        </>
      )}

      {status === 'WAITING' ? (
        waitingNote
      ) : (
        <>
          {me ? (
            <Card className="relative">
              <TypingPanel
                ref={inputRef}
                engine={engine}
                locked={!canType}
                elapsedMs={finishedMs ?? elapsed}
                placeholder={status === 'COUNTDOWN' ? 'Get ready…' : undefined}
                kind={snap.passage.kind}
                onFocus={() => setFocused(true)}
                onBlur={() => setFocused(false)}
                over={eaten}
                fog={
                  // everything shows again once your race is over
                  snap.rules.fog && status !== 'FINISHED' && !eaten
                    ? { level: snap.rules.fog, msSinceGo: perfGo === null ? null : elapsed }
                    : undefined
                }
                finishedSlot={
                  eaten ? (
                    <p className="font-medium text-error" role="status">
                      Eaten! You made it {eatenPct}% of the way.
                    </p>
                  ) : (
                    <p className="font-medium text-correct" role="status">
                      Finished!
                      {state.myResult?.place
                        ? ` ${ordinal(state.myResult.place)} place · ${Math.round(state.myResult.wpm)} WPM`
                        : ''}
                    </p>
                  )
                }
              />
              {canType && !focused && !engine.state.finished && (
                <button
                  type="button"
                  onClick={() => inputRef.current?.focus()}
                  className="absolute inset-0 flex items-center justify-center rounded-lg bg-surface/80 font-medium"
                >
                  Click here or press any key to keep typing
                </button>
              )}
            </Card>
          ) : (
            <Card className="flex flex-col gap-3">
              <p className="text-sm text-muted">
                You&apos;re watching. You can&apos;t type in this race.
              </p>
              <PassageView
                kind={snap.passage.kind}
                text={snap.passage.text}
                committed={0}
                input=""
              />
            </Card>
          )}
          <p className="-ml-2 w-fit rounded-md bg-bg/85 px-2 text-sm text-muted">
            {snap.passage.title} — {snap.passage.author} ({snap.passage.year})
          </p>
        </>
      )}

      <PhotoFinish snapshot={snap} ticksOf={session.ticksOf} />

      <Dialog open={confirmLeave} onClose={() => setConfirmLeave(false)} title="Leave this race?">
        <p className="text-muted">You&apos;ll be marked DNF.</p>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setConfirmLeave(false)}>
            Stay
          </Button>
          <Button variant="danger" onClick={() => void doLeave()}>
            Leave
          </Button>
        </div>
      </Dialog>
    </div>
  );
}

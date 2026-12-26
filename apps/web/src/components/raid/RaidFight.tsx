import { useEffect, useRef, useState } from 'react';
import type { RaidSnapshot, RaidTask } from '@sushi/shared';
import { useCountdown } from '../../hooks/useCountdown';
import { useIgnoreHabitSpace } from '../../hooks/useIgnoreHabitSpace';
import type { RaidSession } from '../../hooks/useRaidSession';
import { useRaidTasks } from '../../hooks/useRaidTasks';
import { useRaidTyping } from '../../hooks/useRaidTyping';
import { toLocalTime } from '../../lib/clock';
import { formatDuration } from '../../lib/format';
import { AttackBadge } from '../boss/AttackWarning';
import { ShieldPrompt } from '../boss/ShieldPrompt';
import { PassageText } from '../race/PassageText';
import { TypingInput } from '../race/TypingInput';
import { Card } from '../ui/Card';
import { useToast } from '../ui/Toast';
import { ChefBoss } from './ChefBoss';
import { taskLabel, TaskList } from './TaskList';

/** One task's word and, if it has a deadline, the time left. */
function TaskPrompt({
  task,
  label,
  onDone,
}: {
  task: RaidTask;
  label: string;
  onDone: () => void;
}) {
  const endsAt = task.endsAt === null ? null : toLocalTime(task.endsAt);
  const msLeft = useCountdown(endsAt);
  const [total] = useState(() => (endsAt === null ? 0 : Math.max(1, endsAt - Date.now())));
  return (
    <ShieldPrompt
      label={label}
      word={task.word}
      msLeft={endsAt === null ? undefined : msLeft}
      totalMs={total}
      onBlock={onDone}
    />
  );
}

/** what to tell a screen reader at once: only what is aimed at you */
function warning(snap: RaidSnapshot, current: RaidTask | null): string {
  if (current && current.assignee === snap.you) {
    return `${taskLabel(current, snap)}! Type ${current.word}.`;
  }
  const me = snap.players.find((p) => p.playerId === snap.you);
  if (me?.downed) return 'You are down. A teammate can revive you.';
  if (me?.frozen) return 'The chef grabbed you! A teammate must rescue you.';
  return snap.windingUp ? 'Attack incoming!' : '';
}

/** The fight: the chef, your words, and the tasks. */
export function RaidFight({
  snapshot: snap,
  session,
}: {
  snapshot: RaidSnapshot;
  session: RaidSession;
}) {
  const toast = useToast();
  const { me, helping, current, choosing } = useRaidTasks(snap);
  const out = !me || me.downed || me.frozen;
  const locked = snap.status !== 'FIGHT' || out || !!current || choosing;
  const engine = useRaidTyping(snap, locked, session.sendWord);
  const timeLeft = useCountdown(snap.endsAt === null ? null : toLocalTime(snap.endsAt));
  const input = useRef<HTMLInputElement>(null);
  const dispatch = useIgnoreHabitSpace(!!current, engine.state, engine.dispatch);

  // back to your own words whenever nothing else wants the focus
  useEffect(() => {
    if (!current && !out) input.current?.focus();
  }, [current, out]);

  function done(task: RaidTask) {
    // somebody else may have been quicker; that is not worth a message
    session.doTask(task.id).catch((e: unknown) => {
      if (e instanceof Error && !e.message.startsWith('That task')) toast.show(e.message);
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <Card className="relative flex flex-col items-center gap-2">
        <span
          className="absolute top-3 right-4 font-mono text-lg tabular-nums"
          aria-label="Time left"
        >
          {formatDuration(Math.ceil(timeLeft / 1000) * 1000)}
        </span>
        <ChefBoss phase={snap.phase} hp={snap.hp} maxHp={snap.maxHp} warning={snap.windingUp} />
      </Card>

      <p aria-live="assertive" className="sr-only" data-testid="raid-warning">
        {warning(snap, current)}
      </p>

      {current && (
        <TaskPrompt
          key={current.id}
          task={current}
          label={`${taskLabel(current, snap)}! Type:`}
          onDone={() => done(current)}
        />
      )}
      <TaskList snapshot={snap} helping={helping} choosing={choosing} />

      <Card className="relative flex flex-col gap-4">
        {snap.windingUp && !out && !current && <AttackBadge />}
        {out && (
          <p role="status" className="font-medium text-error">
            {me?.downed
              ? "You're down. A teammate can revive you."
              : 'The chef has you! Wait for a rescue.'}
          </p>
        )}
        {snap.steamUntil !== null && (
          <p role="status" className="text-muted">
            Steam from the kitchen: words ahead are hidden.
          </p>
        )}
        <PassageText
          text={engine.state.text}
          committed={engine.state.committed}
          input={engine.state.input}
          locked={locked}
          fog={snap.steamUntil === null ? undefined : { level: 'MIST', msSinceGo: 0 }}
        />
        <TypingInput
          ref={input}
          state={engine.state}
          hasError={engine.hasError}
          locked={locked}
          onAction={dispatch}
        />
      </Card>
    </div>
  );
}

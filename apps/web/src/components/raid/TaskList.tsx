import type { RaidSnapshot, RaidTask } from '@sushi/shared';
import { Card } from '../ui/Card';

const VERBS: Record<RaidTask['kind'], string> = {
  SHIELD: 'Block',
  FEAST: 'Feed the chef',
  RESCUE: 'Rescue',
  REVIVE: 'Revive',
};

export function taskLabel(task: RaidTask, snap: RaidSnapshot): string {
  const name = snap.players.find((p) => p.playerId === task.target)?.displayName ?? 'someone';
  return task.kind === 'SHIELD' || task.kind === 'FEAST'
    ? VERBS[task.kind]
    : `${VERBS[task.kind]} ${name}`;
}

export interface TaskListProps {
  snapshot: RaidSnapshot;
  /** teammates' tasks you could take on, in the order of their numbers */
  helping: RaidTask[];
  /** Escape was pressed: a number picks one */
  choosing: boolean;
}

/** The rescues and revives waiting for somebody. */
export function TaskList({ snapshot, helping, choosing }: TaskListProps) {
  if (helping.length === 0) return null;
  return (
    <Card className={`flex flex-col gap-2 ${choosing ? 'border-2 border-primary' : ''}`}>
      <p className="font-medium" role="status">
        {choosing
          ? 'Press the number of the teammate to help (Escape to cancel).'
          : 'A teammate needs you. Press Escape, then a number.'}
      </p>
      <ul aria-label="Teammates in trouble" className="flex flex-col gap-1">
        {helping.map((t, i) => (
          <li key={t.id} className="flex items-center gap-3">
            <kbd className="rounded-sm border border-border px-2 font-mono">{i + 1}</kbd>
            <span>{taskLabel(t, snapshot)}</span>
            <span className="font-mono text-muted">{t.word}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

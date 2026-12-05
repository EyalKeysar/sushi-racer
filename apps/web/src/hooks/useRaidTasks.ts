import { useEffect, useState } from 'react';
import type { RaidSnapshot, RaidTask } from '@sushi/shared';
import { numbered } from '../commands/page';
import { useCommands } from '../commands/useCommands';
import { keysTaken } from '../lib/keyboard';

/** What you can do about the tasks on the table. */
export function raidTasks(snap: RaidSnapshot) {
  const me = snap.players.find((p) => p.playerId === snap.you);
  const able = snap.status === 'FIGHT' && !!me && !me.downed && !me.frozen;
  const mine = able
    ? snap.tasks
        .filter((t) => t.assignee === snap.you)
        .sort((a, b) => (a.endsAt ?? Infinity) - (b.endsAt ?? Infinity))
    : [];
  const helping = able
    ? snap.tasks.filter((t) => t.assignee === null && t.target !== snap.you)
    : [];
  return { me, able, mine, helping };
}

/**
 * Which task's word you are typing: one aimed at you at once; a teammate's only after Escape and
 * its number.
 */
export function useRaidTasks(snap: RaidSnapshot) {
  const { me, able, mine, helping } = raidTasks(snap);
  /** Escape was pressed: waiting for a number */
  const [choosing, setChoosing] = useState(false);
  const [chosen, setChosen] = useState<string | null>(null);
  const helper = helping.find((t) => t.id === chosen) ?? null;
  const current: RaidTask | null = mine[0] ?? helper;

  const offered = helping.length > 0;
  useEffect(() => {
    if (!offered) setChoosing(false);
  }, [offered]);

  useEffect(() => {
    if (!able) return;
    const onKey = (e: KeyboardEvent) => {
      if (keysTaken() || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        // out of a rescue you opened, or into choosing one
        if (chosen) setChosen(null);
        else setChoosing((c) => !c && offered);
        return;
      }
      if (!choosing || !/^[1-9]$/.test(e.key)) return;
      // the number picks a task and is not typed
      e.preventDefault();
      const task = helping[Number(e.key) - 1];
      if (!task) return;
      setChosen(task.id);
      setChoosing(false);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  });

  // the command line's way to Escape and a number
  const names = new Map(snap.players.map((p) => [p.playerId, p.displayName]));
  useCommands(
    able && offered
      ? [
          {
            id: 'rescue',
            words: ['rescue'],
            summary: "Help a teammate: type their task's word (Esc, then its number)",
            group: 'page',
            args: [
              {
                name: 'task',
                kind: 'choice',
                choices: () =>
                  numbered(helping.map((t) => `Rescue ${names.get(t.target) ?? 'a teammate'}`)),
              },
            ],
            run: ({ task }) => {
              const chosenTask = helping[Number(task) - 1];
              if (!chosenTask) return;
              setChosen(chosenTask.id);
              setChoosing(false);
            },
          },
        ]
      : [],
  );

  return { me, mine, helping, current, choosing };
}

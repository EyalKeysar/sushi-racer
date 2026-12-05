import { useCallback, useEffect } from 'react';
import {
  EMOTE_SHORTCUTS,
  EMOTES,
  emoteAchievement,
  type AchievementsDTO,
  type ServerSettings,
} from '@sushi/shared';
import { useIdentity } from '../../context/IdentityContext';
import { emitAck } from '../../hooks/raceJoin';
import { useApi } from '../../hooks/useApi';
import { useCommands } from '../../commands/useCommands';
import { keysTaken } from '../../lib/keyboard';
import { useToast } from '../ui/Toast';

const BUTTON = 'rounded-md border border-border bg-surface px-2 py-1 text-sm hover:bg-surface-2';

export interface EmoteBarProps {
  muted: boolean;
  onMuted: (muted: boolean) => void;
}

/** The emote buttons (Alt+1…8). Using them never takes the focus from your typing. */
export function EmoteBar({ muted, onMuted }: EmoteBarProps) {
  const { identity } = useIdentity();
  const toast = useToast();
  const settings = useApi<ServerSettings>('/api/settings').data;
  const unlocks = useApi<AchievementsDTO>(
    identity?.kind === 'user' ? '/api/achievements' : null,
  ).data;
  const earned = new Set(unlocks?.earned?.map((e) => e.id));
  const available = EMOTES.filter((e) => {
    const needed = emoteAchievement(e.id);
    return !needed || earned.has(needed.id);
  });
  // nothing until the server says emotes are on, so the bar never flashes up and away
  const off = settings?.emotesEnabled !== true;
  const show = toast.show;

  const send = useCallback(
    async (emoteId: string) => {
      const res = await emitAck<null>('race:emote', { emoteId });
      // being a bit quick is not worth a message
      if (!res.ok && res.error.code !== 'RATE_LIMITED') show(res.error.message);
    },
    [show],
  );

  useEffect(() => {
    if (off) return;
    const onKey = (e: KeyboardEvent) => {
      // AltGr reports Ctrl as well, and is typing
      if (keysTaken() || !e.altKey || e.ctrlKey) return;
      const digit = /^Digit([1-9])$/.exec(e.code)?.[1];
      const emote = digit && Number(digit) <= EMOTE_SHORTCUTS ? EMOTES[Number(digit) - 1] : null;
      if (!emote) return;
      e.preventDefault();
      if (!e.repeat) void send(emote.id);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [off, send]);

  useCommands(
    off
      ? []
      : [
          {
            id: 'emote',
            words: ['emote'],
            summary: 'Send an emote (Alt+1…8)',
            group: 'page',
            args: [
              {
                name: 'emote',
                kind: 'choice',
                choices: () => [
                  ...available.map((e, i) => ({ value: String(i + 1), summary: e.text })),
                  ...available.map((e) => ({ value: e.id, summary: e.text })),
                ],
              },
            ],
            run: async ({ emote }) => {
              const chosen = available[Number(emote) - 1] ?? available.find((e) => e.id === emote);
              if (chosen) await send(chosen.id);
            },
          },
        ],
  );

  if (off) return null;
  return (
    <div role="group" aria-label="Emotes" className="flex flex-wrap items-center gap-2">
      {available.map((e, i) => (
        <button
          key={e.id}
          type="button"
          className={BUTTON}
          // the click must not move the focus away from the typing input
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => void send(e.id)}
        >
          {e.text}
          {i < EMOTE_SHORTCUTS && (
            <kbd className="ml-2 font-mono text-xs text-muted">Alt+{i + 1}</kbd>
          )}
        </button>
      ))}
      <button
        type="button"
        aria-pressed={muted}
        className={`${BUTTON} ml-auto ${muted ? 'bg-surface-2 font-medium' : ''}`}
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => onMuted(!muted)}
      >
        Mute emotes
      </button>
    </div>
  );
}

import { RAID_HEARTS, type RaidSnapshot } from '@sushi/shared';
import { Hearts } from '../boss/BossBar';
import { SpeechBubble } from '../race/SpeechBubble';
import { Sushi } from '../sushi/Sushi';
import { Card } from '../ui/Card';

/** Everyone at the table: hearts, damage and who is in trouble. */
export function TeamPanel({
  snapshot,
  bubbles,
}: {
  snapshot: RaidSnapshot;
  bubbles?: Record<string, string>;
}) {
  return (
    <Card>
      <ul aria-label="Team" className="flex flex-wrap gap-4">
        {snapshot.players.map((p) => {
          const state = !p.connected
            ? 'Disconnected'
            : p.downed
              ? 'Down'
              : p.frozen
                ? 'Frozen'
                : null;
          return (
            <li
              key={p.playerId}
              className={`flex items-center gap-2 rounded-md border-2 p-2 ${
                p.playerId === snapshot.you ? 'border-primary' : 'border-border'
              }`}
            >
              <span className={`relative ${state ? 'opacity-50 grayscale' : ''}`}>
                {bubbles?.[p.playerId] && <SpeechBubble emoteId={bubbles[p.playerId]!} />}
                <Sushi kind={p.sushi} cosmetics={p.cosmetics} size={56} decorative />
              </span>
              <span className="flex flex-col">
                <span className="text-sm font-semibold">
                  {p.displayName}
                  {p.playerId === snapshot.you && ' (you)'}
                </span>
                <Hearts hearts={p.hearts} max={RAID_HEARTS} />
                <span className="text-xs text-muted">{p.damage} damage</span>
              </span>
              {state && (
                <span className="rounded-full bg-error-bg px-2 py-0.5 text-xs font-bold text-error">
                  {state}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

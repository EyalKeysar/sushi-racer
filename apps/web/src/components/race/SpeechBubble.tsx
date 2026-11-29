import { emoteById } from '@sushi/shared';

/** What a racer just said, above their sushi. */
export function SpeechBubble({ emoteId }: { emoteId: string }) {
  const emote = emoteById(emoteId);
  if (!emote) return null;
  return (
    <span
      aria-hidden="true"
      data-testid="bubble"
      className="place-pop absolute bottom-full left-1/2 z-20 -translate-x-1/2 rounded-full border border-border bg-surface px-2 py-0.5 text-xs font-medium whitespace-nowrap text-text shadow-card"
    >
      {emote.text}
    </span>
  );
}

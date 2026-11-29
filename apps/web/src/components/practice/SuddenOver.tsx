import { useEffect, useRef } from 'react';
import { useEnterKey } from '../../hooks/useEnterKey';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';

export interface SuddenOverProps {
  /** the streak the mistake ended */
  streak: number;
  best: number;
  onRetry: () => void;
}

/**
 * Shown after a mistake in Sudden Death practice. Focus goes to the message, not the button, so a
 * space typed in full flow cannot skip it; Enter retries.
 */
export function SuddenOver({ streak, best, onRetry }: SuddenOverProps) {
  const message = useRef<HTMLParagraphElement>(null);
  useEffect(() => message.current?.focus(), []);
  useEnterKey(onRetry);

  return (
    <Card className="flex flex-wrap items-center justify-between gap-4">
      <p ref={message} tabIndex={-1} role="alert" className="font-display text-xl font-semibold">
        Eaten! Streak: {streak}. Best: {best}.
      </p>
      <Button onClick={onRetry}>Try again (Enter)</Button>
    </Card>
  );
}

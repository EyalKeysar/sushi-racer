import type { ReactNode } from 'react';
import { Sushi } from '../sushi/Sushi';
import { Button } from './Button';
import { Spinner } from './Spinner';

export type LoadStateProps =
  | { state: 'loading'; label?: string; className?: string }
  | { state: 'empty'; children: ReactNode; action?: ReactNode; className?: string }
  | { state: 'error'; message: string; onRetry?: () => void; className?: string };

/**
 * R19 – the one way a page shows that its data is loading, empty or failed. The error form
 * follows DESIGN §4.2: the message, then **Try again**.
 */
export function LoadState(props: LoadStateProps) {
  const extra = props.className ?? '';
  if (props.state === 'loading') {
    return (
      <p role="status" className={`flex items-center gap-2 text-muted ${extra}`}>
        <Spinner /> {props.label ?? 'Loading…'}
      </p>
    );
  }
  if (props.state === 'empty') {
    return (
      <div className={`flex flex-col items-center gap-3 py-6 text-center text-muted ${extra}`}>
        <Sushi kind="tamago" size={48} face plate decorative />
        <p>{props.children}</p>
        {props.action}
      </div>
    );
  }
  return (
    <div role="alert" className={`flex flex-wrap items-center justify-between gap-4 ${extra}`}>
      <p className="text-error">{props.message}</p>
      {props.onRetry && (
        <Button variant="secondary" onClick={props.onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

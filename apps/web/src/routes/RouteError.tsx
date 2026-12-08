import { useEffect, useRef } from 'react';
import { isRouteErrorResponse, Link, useRouteError } from 'react-router';
import { PLATE_RIMS } from '@sushi/shared';
import { Sushi } from '../components/sushi/Sushi';
import { Button, buttonClasses } from '../components/ui/Button';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

/** R09 – shown in place of a page that crashed while drawing; the header stays usable. */
export function RouteError() {
  useDocumentTitle('Something went wrong');
  const error = useRouteError();
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  const detail = isRouteErrorResponse(error)
    ? `${error.status} ${error.statusText}`
    : error instanceof Error
      ? error.message
      : String(error);

  return (
    <div role="alert" className="flex flex-col items-center gap-6 py-8 text-center">
      <Sushi kind="tamago" rim={PLATE_RIMS[0]} size={112} decorative />
      <h1
        ref={heading}
        tabIndex={-1}
        className="font-display text-[1.75rem] leading-9 font-semibold"
      >
        Something went wrong in the kitchen.
      </h1>
      <p className="max-w-md text-muted">
        This page stopped working. Reloading usually fixes it; your races and results are safe.
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <Button onClick={() => location.reload()}>Reload</Button>
        <Link to="/" className={buttonClasses('secondary')}>
          Home
        </Link>
      </div>
      {import.meta.env.DEV && (
        <pre className="max-w-full overflow-x-auto rounded-md bg-surface-2 p-3 text-left text-sm">
          {detail}
        </pre>
      )}
    </div>
  );
}

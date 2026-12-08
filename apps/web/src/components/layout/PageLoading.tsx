import { Spinner } from '../ui/Spinner';

/** R14 – while the code of a page is loading. */
export function PageLoading() {
  return (
    <div role="status" className="flex items-center justify-center gap-2 py-16 text-muted">
      <Spinner size={20} />
      Loading…
    </div>
  );
}

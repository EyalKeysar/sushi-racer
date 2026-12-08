import { useState } from 'react';
import type { StudioPassage, StudioPassagesDTO } from '@sushi/shared';
import { useApi } from '../../hooks/useApi';
import { apiPost } from '../../lib/api';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Dialog } from '../ui/Dialog';
import { useToast } from '../ui/Toast';
import { DRAFTS_PER_PAGE } from './ReviewList';
import { numbered } from '../../commands/page';
import { useCommands } from '../../commands/useCommands';
import { LoadState } from '../ui/LoadState';

/** The studio passages you can manage. Remount (change `key`) to reload. */
export function MyPassages() {
  const { data, error, reload } = useApi<StudioPassagesDTO>('/api/studio/mine');
  const toast = useToast();
  const [page, setPage] = useState(1);
  const [doomed, setDoomed] = useState<StudioPassage | null>(null);

  const all = data?.passages ?? [];
  const pages = Math.max(1, Math.ceil(all.length / DRAFTS_PER_PAGE));
  const current = Math.min(page, pages);
  const shown = all.slice((current - 1) * DRAFTS_PER_PAGE, current * DRAFTS_PER_PAGE);

  async function remove(p: StudioPassage) {
    setDoomed(null);
    try {
      const { removed } = await apiPost<{ removed: boolean }>(
        `/api/studio/passages/${encodeURIComponent(p.id)}/delete`,
      );
      toast.show(
        removed ? 'Passage deleted' : 'It appears in past races, so it was switched off instead.',
      );
      reload();
    } catch (e) {
      toast.show(e instanceof Error ? e.message : 'Could not delete');
    }
  }

  const pick = (n: unknown) => all[Number(n) - 1];
  useCommands(
    all.length > 0
      ? [
          {
            id: 'delete',
            words: ['delete', 'disable'],
            summary: 'Delete one of your passages (one used in races is switched off)',
            group: 'page',
            args: [
              {
                name: 'passage',
                kind: 'choice',
                choices: () => numbered(all.map((p) => `${p.title}: ${p.text.slice(0, 40)}`)),
              },
            ],
            confirm: ({ passage }) => `Delete “${pick(passage)?.title ?? ''}”?`,
            run: async ({ passage }) => {
              const p = pick(passage);
              if (p) await remove(p);
            },
          },
        ]
      : [],
  );

  return (
    <Card className="flex flex-col gap-3">
      <h2 className="font-display text-xl font-semibold">Your passages</h2>
      {error ? (
        <LoadState state="error" message={error.message} onRetry={reload} />
      ) : !data ? (
        <LoadState state="loading" />
      ) : all.length === 0 ? (
        <LoadState state="empty">Nothing published yet.</LoadState>
      ) : (
        <ul className="flex flex-col divide-y divide-border">
          {shown.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-3 py-2">
              <div className="min-w-0 flex-1">
                <p className="font-medium">
                  {p.title} <span className="text-muted">— {p.author}</span>
                  {p.disabled && <span className="ml-2 text-sm text-muted">(off)</span>}
                </p>
                <p className="truncate font-mono text-xs text-muted">{p.text}</p>
              </div>
              <span className="text-sm text-muted">Difficulty {p.difficulty}</span>
              <Button
                variant="ghost"
                aria-label={`Delete ${p.title}: ${p.text.slice(0, 40)}`}
                onClick={() => setDoomed(p)}
              >
                Delete
              </Button>
            </li>
          ))}
        </ul>
      )}
      {pages > 1 && (
        <div className="flex items-center justify-end gap-3 text-sm">
          <span className="text-muted">
            Page {current} of {pages}
          </span>
          <Button variant="secondary" disabled={current <= 1} onClick={() => setPage(current - 1)}>
            Previous
          </Button>
          <Button
            variant="secondary"
            disabled={current >= pages}
            onClick={() => setPage(current + 1)}
          >
            Next
          </Button>
        </div>
      )}
      <Dialog open={doomed !== null} onClose={() => setDoomed(null)} title="Delete this passage?">
        <p className="truncate font-mono text-sm text-muted">{doomed?.text}</p>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setDoomed(null)}>
            Cancel
          </Button>
          <Button variant="danger" onClick={() => doomed && void remove(doomed)}>
            Delete passage
          </Button>
        </div>
      </Dialog>
    </Card>
  );
}

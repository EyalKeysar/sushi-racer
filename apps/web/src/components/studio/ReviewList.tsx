import { difficulty, validatePassage } from '@sushi/shared';
import { Button } from '../ui/Button';

export interface Draft {
  /** stable while passages are merged and removed */
  key: number;
  text: string;
}

export const DRAFTS_PER_PAGE = 20;

export interface ReviewListProps {
  drafts: Draft[];
  page: number;
  onPage: (page: number) => void;
  onChange: (drafts: Draft[]) => void;
}

/** Step 2: the proposed passages, a page at a time, each editable. */
export function ReviewList({ drafts, page, onPage, onChange }: ReviewListProps) {
  const pages = Math.max(1, Math.ceil(drafts.length / DRAFTS_PER_PAGE));
  const current = Math.min(page, pages);
  const first = (current - 1) * DRAFTS_PER_PAGE;

  const edit = (i: number, text: string) =>
    onChange(drafts.map((d, k) => (k === i ? { ...d, text } : d)));
  const remove = (i: number) => onChange(drafts.filter((_, k) => k !== i));
  const merge = (i: number) => {
    const a = drafts[i];
    const b = drafts[i + 1];
    if (!a || !b) return;
    const joined = { ...a, text: `${a.text} ${b.text}` };
    onChange([...drafts.slice(0, i), joined, ...drafts.slice(i + 2)]);
  };

  return (
    <div className="flex flex-col gap-4">
      <ol className="flex flex-col gap-4" start={first + 1}>
        {drafts.slice(first, first + DRAFTS_PER_PAGE).map((d, offset) => {
          const i = first + offset;
          const problem = validatePassage(d);
          const id = `draft-${d.key}`;
          return (
            <li key={d.key} className="flex flex-col gap-1">
              <label htmlFor={id} className="text-sm font-medium">
                Passage {i + 1}
              </label>
              <textarea
                id={id}
                rows={4}
                value={d.text}
                aria-invalid={problem ? true : undefined}
                aria-describedby={problem ? `${id}-problem` : undefined}
                onChange={(e) => edit(i, e.target.value)}
                className={`rounded-md border bg-surface p-3 font-mono text-sm ${
                  problem ? 'border-error' : 'border-border'
                }`}
              />
              {problem && (
                <p id={`${id}-problem`} className="text-sm text-error">
                  {problem}
                </p>
              )}
              <div className="flex flex-wrap items-center gap-3 text-sm text-muted">
                <span className="tabular-nums">{d.text.length} characters</span>
                <span>Difficulty {difficulty(d.text)}</span>
                <span className="ml-auto flex gap-2">
                  <Button
                    variant="ghost"
                    aria-label={`Merge passage ${i + 1} with next`}
                    disabled={i === drafts.length - 1}
                    onClick={() => merge(i)}
                  >
                    Merge with next
                  </Button>
                  <Button
                    variant="ghost"
                    aria-label={`Remove passage ${i + 1}`}
                    onClick={() => remove(i)}
                  >
                    Remove
                  </Button>
                </span>
              </div>
            </li>
          );
        })}
      </ol>
      {pages > 1 && (
        <div className="flex items-center justify-end gap-3 text-sm">
          <span className="text-muted">
            Page {current} of {pages}
          </span>
          <Button variant="secondary" disabled={current <= 1} onClick={() => onPage(current - 1)}>
            Previous
          </Button>
          <Button
            variant="secondary"
            disabled={current >= pages}
            onClick={() => onPage(current + 1)}
          >
            Next
          </Button>
        </div>
      )}
    </div>
  );
}

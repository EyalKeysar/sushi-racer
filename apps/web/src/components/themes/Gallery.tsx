import type { ThemeDTO, ThemeSpec, ThemesDTO } from '@sushi/shared';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';

export interface GalleryProps {
  themes: ThemesDTO;
  /** guests have no themes of their own to list */
  account: boolean;
  /** change one of your themes */
  onEdit: (theme: ThemeDTO) => void;
  /** start a new theme from this one */
  onCopy: (spec: ThemeSpec) => void;
  onUse: (spec: ThemeSpec) => void;
  onDelete: (theme: ThemeDTO) => void;
}

function Swatches({ spec }: { spec: ThemeSpec }) {
  return (
    <span aria-hidden="true" className="flex gap-1">
      {(['bg', 'surface', 'primary', 'link', 'belt'] as const).map((token) => (
        <span
          key={token}
          className="h-4 w-4 rounded-full border border-border"
          style={{ backgroundColor: spec.colors[token] }}
        />
      ))}
    </span>
  );
}

/** Saved themes: yours, then what others on this server shared. */
export function Gallery({ themes, account, onEdit, onCopy, onUse, onDelete }: GalleryProps) {
  const own = new Set(themes.mine.map((t) => t.id));
  const others = themes.shared.filter((t) => !own.has(t.id));
  const sections = [
    { title: 'Your themes', list: themes.mine, mine: true },
    { title: 'Shared on this server', list: others, mine: false },
  ].filter((s) => account || !s.mine);

  return (
    <>
      {sections.map(({ title, list, mine }) => (
        <Card key={title} className="flex flex-col gap-2">
          <h2 className="font-display text-lg font-semibold">{title}</h2>
          {list.length === 0 && <p className="text-muted">Nothing here yet.</p>}
          <ul aria-label={title} className="flex flex-col gap-2">
            {list.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center gap-3">
                <Swatches spec={t.spec} />
                <span className="mr-auto font-medium">
                  {t.spec.name}
                  <span className="ml-2 text-sm font-normal text-muted">
                    {mine ? (t.shared ? 'shared' : 'private') : `by ${t.owner}`}
                  </span>
                </span>
                <Button
                  variant="secondary"
                  onClick={() => (mine ? onEdit(t) : onCopy(t.spec))}
                  aria-label={`${mine ? 'Edit' : 'Copy'} ${t.spec.name}`}
                >
                  {mine ? 'Edit' : 'Copy'}
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => onUse(t.spec)}
                  aria-label={`Use ${t.spec.name}`}
                >
                  Use
                </Button>
                {mine && (
                  <Button
                    variant="ghost"
                    onClick={() => onDelete(t)}
                    aria-label={`Delete ${t.spec.name}`}
                  >
                    Delete
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </Card>
      ))}
    </>
  );
}

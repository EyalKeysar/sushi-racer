export interface ResultItem {
  id: number;
  line: string;
  text: string;
  error?: boolean;
}

/** The last few things the command line said. */
export function Results({ items }: { items: readonly ResultItem[] }) {
  if (!items.length) return null;
  return (
    <ol aria-label="Results" className="flex flex-col gap-2 border-t border-border px-4 py-3">
      {items.map((r) => (
        <li key={r.id} className="text-sm">
          <p className="font-mono text-muted">› {r.line}</p>
          {r.text && (
            <p className={`whitespace-pre-wrap ${r.error ? 'text-error' : ''}`}>{r.text}</p>
          )}
        </li>
      ))}
    </ol>
  );
}

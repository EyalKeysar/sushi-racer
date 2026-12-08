import { useState, type FormEvent } from 'react';
import type { AdminPassageRow, AdminPassagesDTO } from '@sushi/shared';
import { useApi } from '../../hooks/useApi';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { TextField } from '../ui/TextField';
import { Pager, SELECT, TD, TH, useAdminPost } from './shared';
import { LoadState } from '../ui/LoadState';

function Row({ p, onChange }: { p: AdminPassageRow; onChange: () => void }) {
  const post = useAdminPost();
  const [busy, setBusy] = useState(false);

  async function toggle(on: boolean) {
    setBusy(true);
    await post(`/passages/${encodeURIComponent(p.id)}/disabled`, { disabled: !on });
    setBusy(false);
    onChange();
  }

  return (
    <tr className="border-b border-border last:border-0">
      <td className={TD}>
        <span className="font-medium">{p.title}</span>
        <span className="block text-muted">{p.author}</span>
        <span className="block max-w-md truncate font-mono text-xs text-muted">{p.text}</span>
      </td>
      <td className={TD}>{p.kind === 'code' ? (p.language ?? 'code') : 'prose'}</td>
      <td className={TD}>{p.source === 'studio' ? 'Studio' : 'Built in'}</td>
      <td className={`${TD} tabular-nums`}>{p.difficulty || '—'}</td>
      <td className={TD}>
        <label className="flex items-center gap-2 whitespace-nowrap">
          <input
            type="checkbox"
            role="switch"
            className="h-4 w-4 accent-primary"
            aria-label={`Use ${p.title}: ${p.text.slice(0, 40)}`}
            checked={!p.disabled}
            disabled={busy}
            onChange={(e) => void toggle(e.target.checked)}
          />
          {p.disabled ? 'Off' : 'On'}
        </label>
        {!p.active && <span className="block text-xs text-muted">Retired in the seed file</span>}
      </td>
    </tr>
  );
}

export function PassagesTab() {
  const [draft, setDraft] = useState('');
  const [query, setQuery] = useState({ q: '', kind: '', page: 1 });
  const params = new URLSearchParams({ page: String(query.page) });
  if (query.q) params.set('q', query.q);
  if (query.kind) params.set('kind', query.kind);
  const path = `/api/admin/passages?${params}`;
  const { data, error, reload } = useApi<AdminPassagesDTO>(path);

  function search(e: FormEvent) {
    e.preventDefault();
    setQuery((q) => ({ ...q, q: draft.trim(), page: 1 }));
  }

  return (
    <Card className="flex flex-col gap-4">
      <form onSubmit={search} className="flex flex-wrap items-end gap-2">
        <TextField
          label="Title or author"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
        <label className="flex flex-col gap-1 text-sm font-medium">
          Kind
          <select
            className={SELECT}
            value={query.kind}
            onChange={(e) => setQuery((q) => ({ ...q, kind: e.target.value, page: 1 }))}
          >
            <option value="">All</option>
            <option value="prose">Prose</option>
            <option value="code">Code</option>
          </select>
        </label>
        <Button type="submit" variant="secondary">
          Filter
        </Button>
      </form>
      {error && <LoadState state="error" message={error.message} onRetry={reload} />}
      {!data && !error && <LoadState state="loading" />}
      {data && (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <caption className="sr-only">Passages</caption>
              <thead className="border-b border-border text-xs text-muted uppercase">
                <tr>
                  {['Passage', 'Kind', 'Source', 'Level', 'In use'].map((h) => (
                    <th key={h} scope="col" className={TH}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.passages.map((p) => (
                  <Row key={p.id} p={p} onChange={reload} />
                ))}
              </tbody>
            </table>
          </div>
          {data.passages.length === 0 && <p className="text-muted">No passages found.</p>}
          <Pager
            page={query.page}
            total={data.total}
            onPage={(page) => setQuery((q) => ({ ...q, page }))}
          />
        </>
      )}
    </Card>
  );
}

import { useState } from 'react';
import type { AdminServerDTO } from '@sushi/shared';
import { useApi } from '../../hooks/useApi';
import { formatDateTime } from '../../lib/format';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { StatTile } from '../ui/StatTile';
import { TD, TH, useAdminPost } from './shared';
import { LoadState } from '../ui/LoadState';

function uptime(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  if (days > 0) return `${days}d ${hours % 24}h`;
  return hours > 0 ? `${hours}h ${minutes % 60}m` : `${minutes}m`;
}

const megabytes = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(1)} MB`;

export function ServerTab() {
  const { data, error, reload } = useApi<AdminServerDTO>('/api/admin/server');
  const post = useAdminPost();
  const [busy, setBusy] = useState(false);
  const [file, setFile] = useState<string | null>(null);

  async function backUp() {
    setBusy(true);
    const res = await post<{ file: string }>('/backup');
    setBusy(false);
    if (!res) return;
    setFile(res.file);
    reload();
  }

  return (
    <div className="flex flex-col gap-4">
      {error && <LoadState state="error" message={error.message} onRetry={reload} />}
      {!data && !error && <LoadState state="loading" />}
      {data && (
        <>
          <Card className="flex flex-col gap-4">
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <StatTile label="Version" value={data.version} />
              <StatTile label="Running for" value={uptime(data.uptimeSec)} />
              <StatTile label="Database" value={megabytes(data.dbBytes)} />
              <StatTile
                label="Last automatic backup"
                value={data.lastAutoBackupAt ? formatDateTime(data.lastAutoBackupAt) : 'Never'}
              />
            </div>
            <Button className="self-start" onClick={() => void backUp()} loading={busy}>
              Back up now
            </Button>
            {file && (
              <p role="status" className="text-sm break-all">
                Backup written to {file}
              </p>
            )}
          </Card>
          <Card className="overflow-x-auto">
            <h2 className="mb-2 font-display text-xl font-semibold">Admin actions</h2>
            {data.audit.length === 0 ? (
              <p className="text-muted">Nothing yet.</p>
            ) : (
              <table className="w-full text-sm">
                <caption className="sr-only">Admin actions</caption>
                <thead className="border-b border-border text-xs text-muted uppercase">
                  <tr>
                    {['When', 'Admin', 'Action', 'Target'].map((h) => (
                      <th key={h} scope="col" className={TH}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.audit.map((a) => (
                    <tr key={a.id} className="border-b border-border last:border-0">
                      <td className={`${TD} whitespace-nowrap`}>{formatDateTime(a.createdAt)}</td>
                      <td className={TD}>{a.admin ?? '(deleted)'}</td>
                      <td className={TD}>{a.action}</td>
                      <td className={`${TD} break-all`}>{a.target}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>
        </>
      )}
    </div>
  );
}

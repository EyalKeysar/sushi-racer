import { useState } from 'react';
import type { ThemeDTO, ThemesDTO } from '@sushi/shared';
import { useApi } from '../../hooks/useApi';
import { apiPost } from '../../lib/api';
import { themesChanged } from '../../themes/useThemes';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { useToast } from '../ui/Toast';
import { ConfirmDialog, TD, TH } from './shared';
import { LoadState } from '../ui/LoadState';

/** Themes shared on this server; an admin can take one down. */
export function ThemesTab() {
  const { data, error, reload } = useApi<ThemesDTO>('/api/themes');
  const [doomed, setDoomed] = useState<ThemeDTO | null>(null);
  const toast = useToast();

  async function remove(theme: ThemeDTO) {
    try {
      await apiPost(`/api/themes/${encodeURIComponent(theme.id)}/delete`);
      toast.show('Theme deleted');
      themesChanged();
      reload();
    } catch (e) {
      toast.show(e instanceof Error ? e.message : 'That did not work');
    }
    setDoomed(null);
  }

  if (error) return <LoadState state="error" message={error.message} onRetry={reload} />;
  if (!data) return <LoadState state="loading" />;
  return (
    <Card className="overflow-x-auto">
      {data.shared.length === 0 ? (
        <p className="text-muted">No shared themes.</p>
      ) : (
        <table className="w-full text-sm">
          <caption className="sr-only">Shared themes</caption>
          <thead className="border-b border-border text-xs text-muted uppercase">
            <tr>
              {['Name', 'By', ''].map((h) => (
                <th key={h} scope="col" className={TH}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.shared.map((t) => (
              <tr key={t.id} className="border-b border-border last:border-0">
                <th scope="row" className={`${TD} text-left font-medium`}>
                  {t.spec.name}
                </th>
                <td className={TD}>{t.owner}</td>
                <td className={`${TD} text-right`}>
                  <Button
                    variant="ghost"
                    onClick={() => setDoomed(t)}
                    aria-label={`Delete ${t.spec.name} by ${t.owner}`}
                  >
                    Delete
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {doomed && (
        <ConfirmDialog
          title={`Delete ${doomed.spec.name}?`}
          confirmLabel="Delete theme"
          onCancel={() => setDoomed(null)}
          onConfirm={() => remove(doomed)}
        >
          <p className="text-muted">It disappears for everyone, its maker included.</p>
        </ConfirmDialog>
      )}
    </Card>
  );
}

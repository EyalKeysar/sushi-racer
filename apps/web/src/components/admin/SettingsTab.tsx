import { useEffect, useState } from 'react';
import type { ServerSettings } from '@sushi/shared';
import { useApi } from '../../hooks/useApi';
import { Card } from '../ui/Card';
import { SELECT, useAdminPost } from './shared';
import { LoadState } from '../ui/LoadState';

const CHECKS: { key: 'registrationOpen' | 'emotesEnabled'; label: string }[] = [
  { key: 'registrationOpen', label: 'Allow sign-ups' },
  { key: 'emotesEnabled', label: 'Allow emotes in races' },
];

export function SettingsTab() {
  const { data, error, reload } = useApi<ServerSettings>('/api/admin/settings');
  const [settings, setSettings] = useState<ServerSettings | null>(null);
  const post = useAdminPost();
  useEffect(() => setSettings(data), [data]);

  async function change(partial: Partial<ServerSettings>) {
    const saved = await post<ServerSettings>('/settings', partial);
    if (saved) setSettings(saved);
  }

  if (error) return <LoadState state="error" message={error.message} onRetry={reload} />;
  if (!settings) return <LoadState state="loading" />;

  return (
    <Card className="flex flex-col gap-4">
      {CHECKS.map(({ key, label }) => (
        <label key={key} className="flex items-center gap-2 font-medium">
          <input
            type="checkbox"
            className="h-4 w-4 accent-primary"
            checked={settings[key]}
            onChange={(e) => void change({ [key]: e.target.checked })}
          />
          {label}
        </label>
      ))}
      <label className="flex flex-wrap items-center gap-2 font-medium">
        Passage studio
        <select
          className={SELECT}
          value={settings.studioAccess}
          onChange={(e) =>
            void change({
              studioAccess: e.target.value === 'accounts' ? 'accounts' : 'admins',
            })
          }
        >
          <option value="admins">Admins only</option>
          <option value="accounts">All accounts</option>
        </select>
      </label>
    </Card>
  );
}

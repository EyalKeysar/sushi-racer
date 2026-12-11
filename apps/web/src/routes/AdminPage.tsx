import { useState } from 'react';
import type { AdminUserRow } from '@sushi/shared';
import { adminCommands } from '../commands/pages/admin';
import { useCommands } from '../commands/useCommands';
import { ConfirmPasswordHost } from '../components/admin/ConfirmPassword';
import { LiveTab } from '../components/admin/LiveTab';
import { NoticeTab } from '../components/admin/NoticeTab';
import { PassagesTab } from '../components/admin/PassagesTab';
import { PlayersTab } from '../components/admin/PlayersTab';
import { ServerTab } from '../components/admin/ServerTab';
import { SettingsTab } from '../components/admin/SettingsTab';
import { ThemesTab } from '../components/admin/ThemesTab';
import { Spinner } from '../components/ui/Spinner';
import { Tabs } from '../components/ui/Tabs';
import { useIdentity } from '../context/IdentityContext';
import { NotFoundPage } from './NotFoundPage';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

const TABS = [
  { value: 'live', label: 'Live', Panel: LiveTab },
  { value: 'broadcast', label: 'Broadcast', Panel: NoticeTab },
  { value: 'players', label: 'Players', Panel: PlayersTab },
  { value: 'passages', label: 'Passages', Panel: PassagesTab },
  { value: 'themes', label: 'Themes', Panel: ThemesTab },
  { value: 'settings', label: 'Settings', Panel: SettingsTab },
  { value: 'server', label: 'Server', Panel: ServerTab },
] as const;

type Tab = (typeof TABS)[number]['value'];

function ControlRoom() {
  useDocumentTitle('Admin');
  const [tab, setTab] = useState<Tab>('live');
  /** the account whose password form the command line opened, and how often it did */
  const [reset, setReset] = useState<{ user: AdminUserRow; n: number } | null>(null);
  const { Panel } = TABS.find((t) => t.value === tab) ?? TABS[0];
  useCommands(
    adminCommands({
      tabs: TABS,
      setTab: (t) => setTab(t as Tab),
      resetPassword: (user) => {
        setReset((r) => ({ user, n: (r?.n ?? 0) + 1 }));
        setTab('players');
      },
    }),
  );
  return (
    <div className="flex flex-col gap-6">
      <h1 tabIndex={-1} className="font-display text-[1.75rem] leading-9 font-semibold">
        Control room
      </h1>
      <div className="overflow-x-auto">
        <Tabs label="Control room" options={[...TABS]} value={tab} onChange={setTab} />
      </div>
      {tab === 'players' && reset ? <PlayersTab key={reset.n} resetFor={reset.user} /> : <Panel />}
      <ConfirmPasswordHost />
    </div>
  );
}

/** /admin – for admins; to everyone else it does not exist. */
export function AdminPage() {
  const { isAdmin, loading } = useIdentity();
  if (loading) return <Spinner />;
  return isAdmin ? <ControlRoom /> : <NotFoundPage />;
}

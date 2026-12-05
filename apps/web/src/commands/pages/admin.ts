import {
  NOTICE_MAX_LENGTH,
  NOTICE_MAX_MINUTES,
  type AdminUserRow,
  type AdminUsersDTO,
  type LiveDTO,
} from '@sushi/shared';
import { apiGet, apiPost } from '../../lib/api';
import type { Command, CommandContext } from '../types';

export const PLAYER_ACTIONS = ['rename', 'reset-password', 'sign-out', 'delete'] as const;
type PlayerAction = (typeof PLAYER_ACTIONS)[number];

export interface AdminCommandDeps {
  tabs: readonly { value: string; label: string }[];
  setTab: (tab: string) => void;
  /** opens the Players tab's own password form for this account */
  resetPassword: (user: AdminUserRow) => void;
}

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
const admin = (ctx: CommandContext) => ctx.admin;

async function findUser(name: string): Promise<AdminUserRow> {
  const { users } = await apiGet<AdminUsersDTO>(
    `/api/admin/users?page=1&q=${encodeURIComponent(name)}`,
  );
  const user = users.find((u) => same(u.username, name));
  if (!user) throw new Error(`No account named ${name}.`);
  return user;
}

async function liveRaces() {
  return (await apiGet<LiveDTO>('/api/admin/live')).races;
}

/**
 * The control room's commands. They exist only on the control room, which only admins can open,
 * and each one checks `admin` too; the server checks every request again.
 */
export function adminCommands(d: AdminCommandDeps): Command[] {
  const base = { group: 'admin' as const, available: admin };
  return [
    {
      ...base,
      id: 'tab',
      words: ['tab'],
      summary: 'Open a tab of the control room',
      args: [
        {
          name: 'tab',
          kind: 'choice',
          choices: () => d.tabs.map((t) => ({ value: t.value, summary: t.label })),
        },
      ],
      run: ({ tab }) => d.setTab(String(tab)),
    },
    {
      ...base,
      id: 'kick',
      words: ['kick'],
      summary: 'Remove a racer from their race',
      args: [{ name: 'player', kind: 'text', summary: 'their name, in "quotes" if it has spaces' }],
      confirm: ({ player }) => `Kick ${String(player)}? They are told why.`,
      run: async ({ player }) => {
        const name = String(player);
        const found = (await liveRaces()).flatMap((race) =>
          race.racers.filter((r) => same(r.displayName, name)).map((r) => ({ race, r })),
        );
        if (found.length === 0) return { error: `Nobody called ${name} is racing.` };
        if (found.length > 1) return { error: `${found.length} racers are called ${name}.` };
        const { race, r } = found[0]!;
        await apiPost(`/api/admin/races/${encodeURIComponent(race.channelId)}/kick`, {
          racerId: r.racerId,
        });
        return { message: `${r.displayName} was kicked.` };
      },
    },
    {
      ...base,
      id: 'end',
      words: ['end'],
      summary: 'End a race now (its room code, or a racer in it)',
      args: [{ name: 'race', kind: 'text' }],
      confirm: () => 'End that race? Anyone still typing is marked DNF.',
      run: async ({ race }) => {
        const key = String(race);
        const races = (await liveRaces()).filter(
          (r) =>
            (r.roomCode !== null && same(r.roomCode, key)) ||
            r.racers.some((x) => same(x.displayName, key)),
        );
        if (races.length === 0) return { error: `No live race matches ${key}.` };
        if (races.length > 1) return { error: `${races.length} races match ${key}.` };
        await apiPost(`/api/admin/races/${encodeURIComponent(races[0]!.channelId)}/end`);
        return { message: 'Race ended.' };
      },
    },
    {
      ...base,
      id: 'notice',
      words: ['notice', 'broadcast'],
      summary: 'Show everyone a message ("notice clear" takes it down)',
      args: [
        { name: 'message', kind: 'text', summary: 'in "quotes", or clear' },
        { name: 'minutes', kind: 'number', optional: true, summary: 'how long, 5 if not given' },
      ],
      run: async ({ message, minutes = 5 }) => {
        const text = String(message).trim();
        if (text.toLowerCase() === 'clear') {
          await apiPost('/api/admin/notice/clear');
          return { message: 'Broadcast cleared' };
        }
        const m = Number(minutes);
        if (!Number.isInteger(m) || m < 1 || m > NOTICE_MAX_MINUTES) {
          return { error: `Minutes must be a whole number from 1 to ${NOTICE_MAX_MINUTES}.` };
        }
        if (!text) return { error: 'Missing message.' };
        if (text.length > NOTICE_MAX_LENGTH) {
          return { error: `A message can be at most ${NOTICE_MAX_LENGTH} characters.` };
        }
        await apiPost('/api/admin/notice', { message: text, minutes: m });
        return { message: 'Broadcast sent' };
      },
    },
    {
      ...base,
      id: 'player',
      words: ['player'],
      summary: 'Rename, reset the password of, sign out or delete an account',
      args: [
        { name: 'name', kind: 'text' },
        {
          name: 'action',
          kind: 'choice',
          choices: () => PLAYER_ACTIONS.map((value) => ({ value })),
        },
        { name: 'to', kind: 'text', optional: true, summary: 'the new name, for rename' },
      ],
      confirm: ({ name, action }) =>
        action === 'delete'
          ? `Delete ${String(name)} for good? Their results stay, under the same name.`
          : action === 'sign-out'
            ? `Sign ${String(name)} out everywhere?`
            : null,
      run: async (args) => {
        const act = args.action as PlayerAction;
        const renamed = args.to;
        if (act === 'rename' && renamed === undefined) return { error: 'Missing new name.' };
        const user = await findUser(String(args.name));
        const path = `/api/admin/users/${encodeURIComponent(user.id)}`;
        if (act === 'reset-password') {
          // a password never goes through the command line
          d.resetPassword(user);
          return;
        }
        if (act === 'rename') {
          await apiPost(`${path}/rename`, { username: String(renamed) });
          return { message: 'Renamed' };
        }
        if (act === 'sign-out') {
          await apiPost(`${path}/signout`);
          return { message: 'Signed out' };
        }
        await apiPost(`${path}/delete`, { confirmUsername: user.username });
        return { message: 'Account deleted' };
      },
    },
    {
      ...base,
      id: 'backup',
      words: ['backup'],
      summary: 'Back up the database now',
      run: async () => {
        const { file } = await apiPost<{ file: string }>('/api/admin/backup');
        return { message: `Backup written to ${file}` };
      },
    },
  ];
}

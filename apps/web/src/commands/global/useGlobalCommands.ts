import { useNavigate } from 'react-router';
import { useIdentity } from '../../context/IdentityContext';
import { usePrefs } from '../../context/PrefsContext';
import { emitAck } from '../../hooks/raceJoin';
import { useThemes } from '../../themes/useThemes';
import { useCommandLineOpen } from '../commandLineStore';
import type { Command } from '../types';
import { accountCommands } from './account';
import type { GlobalDeps } from './deps';
import { goCommands } from './go';
import { lookCommands } from './look';
import { playCommands } from './play';

async function createRoom(): Promise<string> {
  const res = await emitAck<{ code: string }>('room:create', {});
  if (!res.ok) throw new Error(res.error.message);
  return res.data.code;
}

/** The commands that work on every page (docs/COMMAND_LINE_PLAN.md §3, first table). */
export function globalCommands(deps: GlobalDeps): Command[] {
  return [
    ...playCommands(deps),
    ...goCommands(deps),
    ...accountCommands(deps),
    ...lookCommands(deps),
  ];
}

export function useGlobalCommands(): Command[] {
  const navigate = useNavigate();
  const prefs = usePrefs();
  const { identity, setSushi, logout } = useIdentity();
  // your themes are only asked for while the command line is open
  const open = useCommandLineOpen();
  const themes = useThemes(open ? identity?.id : undefined);
  return globalCommands({
    ...prefs,
    back: () => void navigate(-1),
    createRoom,
    username: identity?.kind === 'user' ? identity.displayName : null,
    hasIdentity: !!identity,
    setSushi,
    logout,
    themes,
  });
}

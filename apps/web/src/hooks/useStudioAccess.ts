import type { ServerSettings } from '@sushi/shared';
import { useIdentity } from '../context/IdentityContext';
import { useApi } from './useApi';

/**
 * Whether you may use the passage studio: admins always, accounts when the settings allow it.
 * `null` while that is still being found out. Pass `enabled: false` to ask nothing.
 */
export function useStudioAccess(enabled = true): boolean | null {
  const { identity, isAdmin, loading } = useIdentity();
  const account = identity?.kind === 'user';
  const { data, error } = useApi<ServerSettings>(
    enabled && account && !isAdmin ? '/api/settings' : null,
  );
  if (loading) return null;
  if (isAdmin) return true;
  if (!account || error) return false;
  return data ? data.studioAccess === 'accounts' : null;
}

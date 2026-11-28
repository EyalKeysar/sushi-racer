import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { Identity, SushiKind } from '@sushi/shared';
import { apiGet, apiPatch } from '../lib/api';

interface IdentityState {
  identity: Identity | null;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  setSushi: (sushi: SushiKind) => Promise<void>;
}

const IdentityContext = createContext<IdentityState | null>(null);

export function IdentityProvider({
  children,
  initial = null,
}: {
  children: ReactNode;
  /** tests: skip the network call */
  initial?: Identity | null;
}) {
  const [identity, setIdentity] = useState<Identity | null>(initial);
  const [loading, setLoading] = useState(initial === null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const { identity: id } = await apiGet<{ identity: Identity }>('/api/me');
      setIdentity(id);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load your identity');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initial === null) void refresh();
  }, [initial, refresh]);

  const setSushi = useCallback(async (sushi: SushiKind) => {
    const { identity: id } = await apiPatch<{ identity: Identity }>('/api/me', { sushi });
    setIdentity(id);
  }, []);

  const value = useMemo(
    () => ({ identity, loading, error, refresh, setSushi }),
    [identity, loading, error, refresh, setSushi],
  );
  return <IdentityContext.Provider value={value}>{children}</IdentityContext.Provider>;
}

export function useIdentity() {
  const ctx = useContext(IdentityContext);
  if (!ctx) throw new Error('useIdentity must be used inside IdentityProvider');
  return ctx;
}

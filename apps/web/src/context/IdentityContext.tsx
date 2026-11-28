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
import { apiGet, apiPatch, apiPost } from '../lib/api';
import { getSocket } from '../lib/socket';
import { syncClock } from '../lib/clock';

export type SocketStatus = 'connecting' | 'connected' | 'disconnected';

export interface SignupInput {
  username: string;
  password: string;
  sushi: SushiKind;
}

interface IdentityState {
  identity: Identity | null;
  loading: boolean;
  error: string | null;
  socketStatus: SocketStatus;
  refresh: () => Promise<void>;
  setSushi: (sushi: SushiKind) => Promise<void>;
  login: (username: string, password: string) => Promise<void>;
  signup: (input: SignupInput) => Promise<void>;
  logout: () => Promise<void>;
  /** disconnect + connect so the handshake carries new cookies (after login/logout) */
  reconnectSocket: () => void;
}

const IdentityContext = createContext<IdentityState | null>(null);

export function IdentityProvider({
  children,
  initial = null,
  autoConnect = initial === null,
}: {
  children: ReactNode;
  /** tests: skip the network call */
  initial?: Identity | null;
  /** connect the shared socket once identity is known (off in tests) */
  autoConnect?: boolean;
}) {
  const [identity, setIdentity] = useState<Identity | null>(initial);
  const [loading, setLoading] = useState(initial === null);
  const [error, setError] = useState<string | null>(null);
  const [socketStatus, setSocketStatus] = useState<SocketStatus>(
    autoConnect ? 'connecting' : 'connected',
  );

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

  // ARCH §15.2 – connect after /api/me succeeded (so the guest cookie exists)
  const hasIdentity = identity !== null;
  useEffect(() => {
    if (!autoConnect || !hasIdentity) return;
    const socket = getSocket();
    const onConnect = () => {
      setSocketStatus('connected');
      void syncClock(socket);
    };
    const onDisconnect = () => setSocketStatus('disconnected');
    const onError = () => setSocketStatus('disconnected');
    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('connect_error', onError);
    if (socket.connected) onConnect();
    else socket.connect();
    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('connect_error', onError);
    };
  }, [autoConnect, hasIdentity]);

  const reconnectSocket = useCallback(() => {
    if (!autoConnect) return;
    const s = getSocket();
    s.disconnect();
    s.connect();
  }, [autoConnect]);

  const setSushi = useCallback(async (sushi: SushiKind) => {
    const { identity: id } = await apiPatch<{ identity: Identity }>('/api/me', { sushi });
    setIdentity(id);
  }, []);

  const adopt = useCallback(
    (id: Identity) => {
      setIdentity(id);
      reconnectSocket();
    },
    [reconnectSocket],
  );

  const login = useCallback(
    async (username: string, password: string) => {
      const res = await apiPost<{ identity: Identity }>('/api/auth/login', { username, password });
      adopt(res.identity);
    },
    [adopt],
  );

  const signup = useCallback(
    async (input: SignupInput) => {
      const res = await apiPost<{ identity: Identity }>('/api/auth/signup', input);
      adopt(res.identity);
    },
    [adopt],
  );

  const logout = useCallback(async () => {
    await apiPost('/api/auth/logout');
    const { identity: guest } = await apiGet<{ identity: Identity }>('/api/me');
    adopt(guest);
  }, [adopt]);

  const value = useMemo(
    () => ({
      identity,
      loading,
      error,
      socketStatus,
      refresh,
      setSushi,
      login,
      signup,
      logout,
      reconnectSocket,
    }),
    [
      identity,
      loading,
      error,
      socketStatus,
      refresh,
      setSushi,
      login,
      signup,
      logout,
      reconnectSocket,
    ],
  );
  return <IdentityContext.Provider value={value}>{children}</IdentityContext.Provider>;
}

export function useIdentity() {
  const ctx = useContext(IdentityContext);
  if (!ctx) throw new Error('useIdentity must be used inside IdentityProvider');
  return ctx;
}

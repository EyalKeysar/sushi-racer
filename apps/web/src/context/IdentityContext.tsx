import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { Identity, Loadout, SushiKind } from '@sushi/shared';
import { apiGet, apiPatch, apiPost } from '../lib/api';
import { getSocket } from '../lib/socket';
import { createSocketRetry } from '../lib/socketRetry';
import { syncClock } from '../lib/clock';
import { keyStore } from '../lib/keyStore';
import { runStore } from '../lib/runStore';

export type SocketStatus = 'connecting' | 'connected' | 'disconnected';

export interface SignupInput {
  username: string;
  password: string;
  sushi: SushiKind;
}

interface IdentityState {
  identity: Identity | null;
  /** the signed-in account runs this server */
  isAdmin: boolean;
  loading: boolean;
  error: string | null;
  socketStatus: SocketStatus;
  refresh: () => Promise<void>;
  setSushi: (sushi: SushiKind) => Promise<void>;
  /** wears unlocked looks; the socket reconnects so races see them */
  setLoadout: (loadout: Loadout) => Promise<void>;
  login: (username: string, password: string) => Promise<void>;
  signup: (input: SignupInput) => Promise<void>;
  logout: () => Promise<void>;
  /** disconnect + connect so the handshake carries new cookies (after login/logout) */
  reconnectSocket: () => void;
}

interface Me {
  identity: Identity;
  isAdmin?: boolean;
}

const IdentityContext = createContext<IdentityState | null>(null);

export function IdentityProvider({
  children,
  initial = null,
  initialAdmin = false,
  autoConnect = initial === null,
}: {
  children: ReactNode;
  /** tests: skip the network call */
  initial?: Identity | null;
  initialAdmin?: boolean;
  /** connect the shared socket once identity is known (off in tests) */
  autoConnect?: boolean;
}) {
  const [identity, setIdentity] = useState<Identity | null>(initial);
  const [isAdmin, setIsAdmin] = useState(initialAdmin);
  const [loading, setLoading] = useState(initial === null);
  const [error, setError] = useState<string | null>(null);
  const [socketStatus, setSocketStatus] = useState<SocketStatus>(
    autoConnect ? 'connecting' : 'connected',
  );

  // typing history and runs go to the server for accounts, and stay here for guests
  const account = identity?.kind === 'user';
  // set while rendering, not in an effect: pages read their history in effects of their own,
  // and a child's effects run before its parent's
  keyStore.setSignedIn(account);
  runStore.setSignedIn(account);

  const refresh = useCallback(async () => {
    try {
      const me = await apiGet<Me>('/api/me');
      setIdentity(me.identity);
      setIsAdmin(me.isAdmin === true);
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
    const retry = createSocketRetry(socket, refresh);
    const onConnect = () => {
      retry.connected();
      setSocketStatus('connected');
      void syncClock(socket);
    };
    const onDisconnect = (reason: string) => {
      setSocketStatus('disconnected');
      // the server dropped us (an admin signed this account out): ask who we are, then return
      if (reason === 'io server disconnect') void refresh().then(() => socket.connect());
    };
    const onError = () => {
      setSocketStatus('disconnected');
      retry.failed();
    };
    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('connect_error', onError);
    if (socket.connected) onConnect();
    else socket.connect();
    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('connect_error', onError);
      retry.stop();
    };
  }, [autoConnect, hasIdentity, refresh]);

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

  const setLoadout = useCallback(
    async (loadout: Loadout) => {
      const res = await apiPost<{ identity: Identity }>('/api/me/loadout', { loadout });
      setIdentity(res.identity);
      reconnectSocket();
    },
    [reconnectSocket],
  );

  const adopt = useCallback(
    async (id: Identity) => {
      setIsAdmin(false);
      setIdentity(id);
      reconnectSocket();
      await refresh(); // whether this account is an admin
    },
    [reconnectSocket, refresh],
  );

  const login = useCallback(
    async (username: string, password: string) => {
      const res = await apiPost<{ identity: Identity }>('/api/auth/login', { username, password });
      await adopt(res.identity);
    },
    [adopt],
  );

  const signup = useCallback(
    async (input: SignupInput) => {
      const res = await apiPost<{ identity: Identity }>('/api/auth/signup', input);
      await adopt(res.identity);
      keyStore.setSignedIn(true);
      runStore.setSignedIn(true);
      await keyStore.uploadLocal();
      await runStore.uploadLocal();
    },
    [adopt],
  );

  const logout = useCallback(async () => {
    await apiPost('/api/auth/logout');
    const { identity: guest } = await apiGet<Me>('/api/me');
    await adopt(guest);
  }, [adopt]);

  const value = useMemo(
    () => ({
      identity,
      isAdmin,
      loading,
      error,
      socketStatus,
      refresh,
      setSushi,
      setLoadout,
      login,
      signup,
      logout,
      reconnectSocket,
    }),
    [
      identity,
      isAdmin,
      loading,
      error,
      socketStatus,
      refresh,
      setSushi,
      setLoadout,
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

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ErrorCode, RaidSnapshot } from '@sushi/shared';
import { getSocket } from '../lib/socket';
import { emitAck } from './raceJoin';

export interface RaidSessionState {
  snapshot: RaidSnapshot | null;
  error: { code: ErrorCode; message: string } | null;
}

/** Leave scheduled by the last unmounted session (see the join effect below). */
let flushPreviousLeave: (() => void) | null = null;

async function action(event: string, payload: object = {}) {
  const res = await emitAck<null>(event, payload);
  if (!res.ok) throw new Error(res.error.message);
}

/** Your seat at one raid: joins on mount, leaves on the way out, comes back after a drop. */
export function useRaidSession(code: string) {
  const [state, setState] = useState<RaidSessionState>({ snapshot: null, error: null });
  const codeRef = useRef(code); // the page remounts (via key) for another code
  const leftRef = useRef(false);
  const pendingLeave = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const socket = getSocket();
    leftRef.current = false;
    const join = () => {
      void emitAck<RaidSnapshot>('raid:join', { code: codeRef.current }).then((res) => {
        if (leftRef.current) return;
        if (res.ok) setState({ snapshot: res.data, error: null });
        else setState((s) => ({ ...s, error: res.error }));
      });
    };
    const onState = (snapshot: RaidSnapshot) => {
      if (snapshot.code === codeRef.current) setState({ snapshot, error: null });
    };
    const onError = (error: { code: ErrorCode; message: string }) => {
      setState((s) => ({ ...s, error }));
    };
    socket.on('raid:state', onState);
    socket.on('raid:error', onError);
    socket.on('connect', join); // reconnect after a drop: take the seat again

    // React StrictMode remount of this instance: cancel its pending leave and keep the seat.
    // A different instance: its leave must reach the server before we join.
    if (pendingLeave.current) {
      clearTimeout(pendingLeave.current);
      pendingLeave.current = null;
      flushPreviousLeave = null;
    } else {
      flushPreviousLeave?.();
      join();
    }

    return () => {
      socket.off('raid:state', onState);
      socket.off('raid:error', onError);
      socket.off('connect', join);
      const leaveNow = () => {
        if (pendingLeave.current) clearTimeout(pendingLeave.current);
        pendingLeave.current = null;
        flushPreviousLeave = null;
        if (leftRef.current) return;
        leftRef.current = true;
        socket.emit('raid:leave', {}, () => {});
      };
      pendingLeave.current = setTimeout(leaveNow, 0);
      flushPreviousLeave = leaveNow;
    };
  }, []);

  const raidId = state.snapshot?.raidId;
  const sendWord = useCallback(
    (length: number) => {
      if (raidId) getSocket().emit('raid:word', { raidId, length });
    },
    [raidId],
  );
  const actions = useMemo(
    () => ({
      start: () => action('raid:start'),
      rematch: () => action('raid:rematch'),
      doTask: (taskId: string) => action('raid:task', { raidId, taskId }),
    }),
    [raidId],
  );

  return { ...state, sendWord, ...actions };
}

export type RaidSession = ReturnType<typeof useRaidSession>;

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  createEngine,
  PROGRESS_SEND_MS,
  restoreEngine,
  type AckResponse,
  type ErrorCode,
  type FinishResultDTO,
  type RaceSnapshot,
  type RaceTickDTO,
} from '@sushi/shared';
import { getSocket } from '../lib/socket';
import { toLocalTime } from '../lib/clock';
import { raceStorage } from '../lib/raceStorage';
import { useTypingEngine, type TypingEngine } from './useTypingEngine';

export type SessionPhase = 'connecting' | 'joined' | 'error' | 'closed';

export interface RaceSessionState {
  phase: SessionPhase;
  snapshot: RaceSnapshot | null;
  error: { code: ErrorCode; message: string } | null;
  myResult: FinishResultDTO | null;
}

export type RaceSessionKind = { kind: 'public' };

export interface RaceSession {
  state: RaceSessionState;
  engine: TypingEngine;
  /** performance.now() at GO (local), null before */
  perfGo: number | null;
  /** input is typeable */
  canType: boolean;
  leave: () => Promise<void>;
}

function emitAck<T>(event: string, payload: unknown): Promise<AckResponse<T>> {
  const socket = getSocket();
  return new Promise((resolve) => {
    (socket.emit as (ev: string, p: unknown, ack: (r: AckResponse<T>) => void) => void)(
      event,
      payload,
      resolve,
    );
  });
}

/** ARCH §15.3 – socket-driven race state for the race page. */
export function useRaceSession(_opts: RaceSessionKind = { kind: 'public' }): RaceSession {
  const [state, setState] = useState<RaceSessionState>({
    phase: 'connecting',
    snapshot: null,
    error: null,
    myResult: null,
  });
  const [perfGo, setPerfGo] = useState<number | null>(null);
  const snap = state.snapshot;
  const amRacer = !!snap?.you;
  const racing = snap?.status === 'RACING' || snap?.status === 'COUNTDOWN';
  const canType = amRacer && racing && perfGo !== null;
  const engine = useTypingEngine(snap?.passage.text ?? '', { locked: !canType, perfGo });

  const raceIdRef = useRef<string | null>(null);
  const leftRef = useRef(false);
  const finishSent = useRef(false);
  const pendingLeave = useRef<ReturnType<typeof setTimeout> | null>(null);
  const snapRef = useRef(snap);
  snapRef.current = snap;
  /** set when we resumed a race after a reload: engine restores from here */
  const resumed = useRef<{ raceId: string; youCommitted: number } | null>(null);

  /** After a reload, try to resume the stored race; otherwise matchmake. */
  async function joinOrResume(): Promise<AckResponse<RaceSnapshot>> {
    const cur = raceStorage.getCurrent();
    if (cur && cur.mode === 'PUBLIC') {
      const res = await emitAck<RaceSnapshot>('race:resync', {
        raceId: cur.raceId,
        channelId: cur.channelId,
      });
      if (res.ok && res.data.status !== 'FINISHED') {
        resumed.current = { raceId: res.data.raceId, youCommitted: res.data.youCommitted };
        return res;
      }
      raceStorage.clearEngine(cur.raceId);
      raceStorage.clearCurrent();
    }
    return emitAck<RaceSnapshot>('queue:join', {});
  }

  // ---- socket subscriptions + join ----
  useEffect(() => {
    const socket = getSocket();
    leftRef.current = false;
    const onState = (s: RaceSnapshot) => {
      setState((prev) => {
        if (prev.snapshot && prev.snapshot.raceId !== s.raceId) {
          return { ...prev, snapshot: s, myResult: null };
        }
        return { ...prev, snapshot: s, phase: 'joined' };
      });
    };
    const onTick = (t: RaceTickDTO) => {
      setState((prev) => {
        if (!prev.snapshot || prev.snapshot.raceId !== t.raceId) return prev;
        const byId = new Map(t.racers.map((r) => [r.racerId, r]));
        return {
          ...prev,
          snapshot: {
            ...prev.snapshot,
            racers: prev.snapshot.racers.map((r) => ({ ...r, ...byId.get(r.racerId) })),
          },
        };
      });
    };
    const onError = (e: { code: ErrorCode; message: string }) => {
      setState((prev) => ({ ...prev, phase: 'error', error: e }));
    };
    // reconnect after a drop → reattach to the same race (ARCH §13.2)
    const onConnect = () => {
      const s = snapRef.current;
      if (!s?.you || s.status === 'FINISHED') return;
      void emitAck<RaceSnapshot>('race:resync', { raceId: s.raceId, channelId: s.channelId }).then(
        (res) => {
          if (res.ok) setState((prev) => ({ ...prev, snapshot: res.data }));
        },
      );
    };
    socket.on('race:state', onState);
    socket.on('race:tick', onTick);
    socket.on('race:error', onError);
    socket.on('connect', onConnect);

    const unsubscribe = () => {
      socket.off('race:state', onState);
      socket.off('race:tick', onTick);
      socket.off('race:error', onError);
      socket.off('connect', onConnect);
    };

    // React StrictMode remount: cancel the pending leave and keep the existing seat
    if (pendingLeave.current) {
      clearTimeout(pendingLeave.current);
      pendingLeave.current = null;
    } else {
      void joinOrResume().then((res) => {
        if (leftRef.current) return;
        if (res.ok) setState((prev) => ({ ...prev, phase: 'joined', snapshot: res.data }));
        else setState((prev) => ({ ...prev, phase: 'error', error: res.error }));
      });
    }

    return () => {
      unsubscribe();
      pendingLeave.current = setTimeout(() => {
        pendingLeave.current = null;
        if (!leftRef.current) {
          leftRef.current = true;
          socket.emit('race:leave', {}, () => {});
        }
        const cur = raceStorage.getCurrent();
        if (cur) raceStorage.clearEngine(cur.raceId);
        raceStorage.clearCurrent();
      }, 0);
    };
  }, []);

  // ---- new round → fresh engine ----
  const resetEngine = engine.reset;
  useEffect(() => {
    if (!snap || snap.raceId === raceIdRef.current) return;
    raceIdRef.current = snap.raceId;
    finishSent.current = false;
    setPerfGo(null);
    const r = resumed.current;
    if (r && r.raceId === snap.raceId) {
      // ARCH §13.2 – restore the saved engine if it is at least as far as the server knows
      const saved = raceStorage.loadEngine(snap.raceId);
      resetEngine(
        snap.passage.text,
        saved && saved.committed >= r.youCommitted
          ? restoreEngine(snap.passage.text, saved)
          : createEngine(snap.passage.text, r.youCommitted),
      );
      resumed.current = null;
    } else {
      resetEngine(snap.passage.text);
    }
    if (snap.you) {
      raceStorage.setCurrent({
        raceId: snap.raceId,
        channelId: snap.channelId,
        mode: snap.mode,
        roomCode: snap.roomCode,
      });
    }
  }, [snap, resetEngine]);

  // ---- remember progress for a reload (on every commit) ----
  const committed = engine.state.committed;
  useEffect(() => {
    const id = raceIdRef.current;
    if (!id || !snapRef.current?.you) return;
    if (engine.state.finished) {
      raceStorage.clearEngine(id);
      return;
    }
    raceStorage.saveEngine(id, {
      committed,
      totalKeystrokes: engine.state.totalKeystrokes,
      correctKeystrokes: engine.state.correctKeystrokes,
    });
  }, [committed]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- unlock at GO (server goAt converted to local time) ----
  const goAt = snap?.goAt ?? null;
  const status = snap?.status;
  useEffect(() => {
    if (goAt === null || perfGo !== null) return;
    if (status !== 'COUNTDOWN' && status !== 'RACING') return;
    const delay = toLocalTime(goAt) - Date.now();
    const unlock = () => setPerfGo(performance.now() + Math.min(0, delay));
    if (delay <= 0) {
      unlock();
      return;
    }
    const t = setTimeout(unlock, delay);
    return () => clearTimeout(t);
  }, [goAt, status, perfGo]);

  // ---- progress sender (≤ every 100 ms, only on change) ----
  const progressRef = useRef({ committed: 0, progressChars: 0 });
  progressRef.current = { committed: engine.state.committed, progressChars: engine.progressChars };
  useEffect(() => {
    if (!canType || !snap) return;
    const raceId = snap.raceId;
    let last = { committed: -1, progressChars: -1 };
    const id = setInterval(() => {
      const cur = progressRef.current;
      if (cur.committed === last.committed && cur.progressChars === last.progressChars) return;
      if (cur.progressChars >= (snap.passage.text.length || Infinity)) return;
      last = { ...cur };
      getSocket().emit('race:progress', { raceId, ...cur });
    }, PROGRESS_SEND_MS);
    return () => clearInterval(id);
  }, [canType, snap?.raceId]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- finish ----
  const finished = engine.state.finished;
  useEffect(() => {
    if (!finished || finishSent.current || !snap?.you) return;
    finishSent.current = true;
    void emitAck<FinishResultDTO>('race:finish', {
      raceId: snap.raceId,
      totalKeystrokes: engine.state.totalKeystrokes,
      correctKeystrokes: engine.state.correctKeystrokes,
    }).then((res) => {
      if (res.ok) setState((prev) => ({ ...prev, myResult: res.data }));
    });
  }, [finished, snap?.raceId, snap?.you, engine.state]); // eslint-disable-line react-hooks/exhaustive-deps

  const leave = useCallback(async () => {
    if (leftRef.current) return;
    leftRef.current = true;
    if (raceIdRef.current) raceStorage.clearEngine(raceIdRef.current);
    raceStorage.clearCurrent();
    await emitAck<null>('race:leave', {});
  }, []);

  return { state, engine, perfGo, canType, leave };
}

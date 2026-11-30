import { useCallback, useEffect, useRef, useState } from 'react';
import {
  createEngine,
  PROGRESS_SEND_MS,
  restoreEngine,
  type ErrorCode,
  type FinishResultDTO,
  type RaceSnapshot,
  type RaceTickDTO,
} from '@sushi/shared';
import { getSocket } from '../lib/socket';
import { toLocalTime } from '../lib/clock';
import { raceStorage } from '../lib/raceStorage';
import { ENGINE_OPTIONS, useTypingEngine, type TypingEngine } from './useTypingEngine';
import { emitAck, joinOrResume, rejoin, type RaceSessionKind, type Resumed } from './raceJoin';
import { useElimination } from './useElimination';
import { useEmotes, type Emotes } from './useEmotes';
import { useSaveHistory } from './useSaveHistory';
import { useTickHistory } from './useTickHistory';
import type { TickSample } from '../lib/photoFinish';
import { useRoomActions, type RoomActions } from './useRoomActions';

export type { RaceSessionKind };

export type SessionPhase = 'connecting' | 'joined' | 'error' | 'closed';

export interface RaceSessionState {
  phase: SessionPhase;
  snapshot: RaceSnapshot | null;
  error: { code: ErrorCode; message: string } | null;
  myResult: FinishResultDTO | null;
}

export interface RaceSession extends RoomActions {
  state: RaceSessionState;
  engine: TypingEngine;
  /** performance.now() at GO (local), null before */
  perfGo: number | null;
  /** input is typeable */
  canType: boolean;
  /** Sudden Death: you made a mistake in this round */
  eliminated: boolean;
  leave: () => Promise<void>;
  emotes: Emotes;
  /** the round's last ticks (photo finish) */
  ticksOf: (raceId: string) => TickSample[];
}

/** Leave scheduled by the last unmounted session (see the join effect below). */
let flushPreviousLeave: (() => void) | null = null;

/** ARCH §15.3 – socket-driven race state for the race and room pages. */
export function useRaceSession(opts: RaceSessionKind = { kind: 'public' }): RaceSession {
  const kindRef = useRef(opts); // pages remount (via key) when the kind changes
  const [state, setState] = useState<RaceSessionState>({
    phase: 'connecting',
    snapshot: null,
    error: null,
    myResult: null,
  });
  const [perfGo, setPerfGo] = useState<number | null>(null);
  const snap = state.snapshot;
  const me = snap?.racers.find((r) => r.racerId === snap.you);
  const stillRacing = !!me && me.status !== 'FINISHED' && me.status !== 'DNF';
  const racing = snap?.status === 'RACING' || snap?.status === 'COUNTDOWN';
  const [outRound, setOutRound] = useState<string | null>(null);
  const eliminated = !!snap && outRound === snap.raceId;
  const canType = stillRacing && racing && perfGo !== null && !eliminated;
  const engine = useTypingEngine(snap?.passage.text ?? '', { locked: !canType, perfGo });
  useElimination(snap, engine, canType, setOutRound);
  // your race is over once you finish, are knocked out, or the race ends
  const done = engine.state.finished || eliminated || (!!me && snap?.status === 'FINISHED');
  useSaveHistory(engine, done, snap?.raceId ?? null);

  const raceIdRef = useRef<string | null>(null);
  const leftRef = useRef(false);
  const finishSent = useRef(false);
  const pendingLeave = useRef<ReturnType<typeof setTimeout> | null>(null);
  const snapRef = useRef(snap);
  snapRef.current = snap;
  /** set when we resumed a race after a reload: the engine restores from here */
  const resumed = useRef<Resumed | null>(null);

  // ---- socket subscriptions + join ----
  useEffect(() => {
    const socket = getSocket();
    leftRef.current = false;
    const onState = (s: RaceSnapshot) => {
      setState((prev) => {
        const newRound = prev.snapshot && prev.snapshot.raceId !== s.raceId;
        return {
          ...prev,
          snapshot: s,
          phase: 'joined',
          myResult: newRound ? null : prev.myResult,
        };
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
    // reconnect after a drop → reattach to the same race or room (ARCH §13.2)
    const onConnect = () => {
      const s = snapRef.current;
      const kind = kindRef.current;
      if (!s || (kind.kind === 'public' && !s.you)) return;
      // keep showing public results instead of jumping to another race
      if (kind.kind !== 'room' && s.status === 'FINISHED') return;
      void rejoin(kind, s).then((res) => {
        if (leftRef.current) return;
        if (res.ok) setState((prev) => ({ ...prev, phase: 'joined', snapshot: res.data }));
        else setState((prev) => ({ ...prev, phase: 'error', error: res.error }));
      });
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

    // React StrictMode remount of this instance: cancel its pending leave and keep the seat.
    // A different instance (e.g. "Race again"): its leave must reach the server before we join.
    if (pendingLeave.current) {
      clearTimeout(pendingLeave.current);
      pendingLeave.current = null;
      flushPreviousLeave = null;
    } else {
      flushPreviousLeave?.();
      void joinOrResume(kindRef.current).then(({ res, resumed: r }) => {
        if (leftRef.current) return;
        resumed.current = r;
        if (res.ok) setState((prev) => ({ ...prev, phase: 'joined', snapshot: res.data }));
        else setState((prev) => ({ ...prev, phase: 'error', error: res.error }));
      });
    }

    return () => {
      unsubscribe();
      const leaveNow = () => {
        if (pendingLeave.current) clearTimeout(pendingLeave.current);
        pendingLeave.current = null;
        flushPreviousLeave = null;
        if (!leftRef.current) {
          leftRef.current = true;
          socket.emit('race:leave', {}, () => {});
        }
        const cur = raceStorage.getCurrent();
        if (cur) raceStorage.clearEngine(cur.raceId);
        raceStorage.clearCurrent();
      };
      pendingLeave.current = setTimeout(leaveNow, 0);
      flushPreviousLeave = leaveNow;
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
          ? restoreEngine(snap.passage.text, saved, ENGINE_OPTIONS)
          : createEngine(snap.passage.text, r.youCommitted, ENGINE_OPTIONS),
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
  }, [finished, snap?.raceId, snap?.you, engine.state]);

  const leave = useCallback(async () => {
    if (leftRef.current) return;
    leftRef.current = true;
    if (raceIdRef.current) raceStorage.clearEngine(raceIdRef.current);
    raceStorage.clearCurrent();
    await emitAck<null>('race:leave', {});
  }, []);

  const actions = useRoomActions();
  const emotes = useEmotes();
  const ticksOf = useTickHistory();

  return { state, engine, perfGo, canType, eliminated, leave, emotes, ticksOf, ...actions };
}

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  PROGRESS_SEND_MS,
  type AckResponse,
  type ErrorCode,
  type FinishResultDTO,
  type RaceSnapshot,
  type RaceTickDTO,
} from '@sushi/shared';
import { getSocket } from '../lib/socket';
import { toLocalTime } from '../lib/clock';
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

const CURRENT_RACE_KEY = 'sr.currentRace';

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
    socket.on('race:state', onState);
    socket.on('race:tick', onTick);
    socket.on('race:error', onError);

    void emitAck<RaceSnapshot>('queue:join', {}).then((res) => {
      if (leftRef.current) return;
      if (res.ok) setState((prev) => ({ ...prev, phase: 'joined', snapshot: res.data }));
      else setState((prev) => ({ ...prev, phase: 'error', error: res.error }));
    });

    return () => {
      socket.off('race:state', onState);
      socket.off('race:tick', onTick);
      socket.off('race:error', onError);
      if (!leftRef.current) {
        leftRef.current = true;
        socket.emit('race:leave', {}, () => {});
      }
      sessionStorage.removeItem(CURRENT_RACE_KEY);
    };
  }, []);

  // ---- new round → fresh engine ----
  const resetEngine = engine.reset;
  useEffect(() => {
    if (!snap || snap.raceId === raceIdRef.current) return;
    raceIdRef.current = snap.raceId;
    finishSent.current = false;
    setPerfGo(null);
    resetEngine(snap.passage.text);
    if (snap.you) {
      sessionStorage.setItem(
        CURRENT_RACE_KEY,
        JSON.stringify({
          raceId: snap.raceId,
          channelId: snap.channelId,
          mode: snap.mode,
          roomCode: snap.roomCode,
        }),
      );
    }
  }, [snap, resetEngine]);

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
    sessionStorage.removeItem(CURRENT_RACE_KEY);
    await emitAck<null>('race:leave', {});
  }, []);

  return { state, engine, perfGo, canType, leave };
}

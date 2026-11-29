import { useMemo } from 'react';
import type { RaceRules } from '@sushi/shared';
import { emitAck } from './raceJoin';

/** private room host actions; they reject with the server's message */
export interface RoomActions {
  start: () => Promise<void>;
  rematch: () => Promise<void>;
  addBot: () => Promise<void>;
  removeBot: (racerId: string) => Promise<void>;
  setRules: (rules: RaceRules) => Promise<void>;
}

async function roomAction(event: string, payload: object = {}) {
  const res = await emitAck<null>(event, payload);
  if (!res.ok) throw new Error(res.error.message);
}

export function useRoomActions(): RoomActions {
  return useMemo(
    () => ({
      start: () => roomAction('room:start'),
      rematch: () => roomAction('room:rematch'),
      addBot: () => roomAction('room:addBot'),
      removeBot: (racerId: string) => roomAction('room:removeBot', { racerId }),
      setRules: (rules: RaceRules) => roomAction('room:setRules', rules),
    }),
    [],
  );
}

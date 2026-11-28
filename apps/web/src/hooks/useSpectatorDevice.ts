import { useSyncExternalStore } from 'react';
import { isSpectatorDevice, subscribeSpectator } from '../lib/device';

export function useSpectatorDevice(): boolean {
  return useSyncExternalStore(subscribeSpectator, isSpectatorDevice);
}

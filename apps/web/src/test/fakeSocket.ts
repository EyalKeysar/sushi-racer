import { vi } from 'vitest';
import type { SrClientSocket } from '../lib/socket';

type Handler = (...args: unknown[]) => void;

/** Minimal socket.io-client stand-in: records emits, lets tests push server events. */
export function createFakeSocket() {
  const handlers = new Map<string, Set<Handler>>();
  const acks = new Map<string, (payload: unknown) => unknown>();
  const emitted: Array<{ event: string; payload: unknown; at: number }> = [];

  const socket = {
    connected: true,
    on(ev: string, fn: Handler) {
      if (!handlers.has(ev)) handlers.set(ev, new Set());
      handlers.get(ev)!.add(fn);
      return socket;
    },
    off(ev: string, fn: Handler) {
      handlers.get(ev)?.delete(fn);
      return socket;
    },
    emit: vi.fn((event: string, payload: unknown, ack?: (r: unknown) => void) => {
      emitted.push({ event, payload, at: Date.now() });
      const responder = acks.get(event);
      if (ack) ack(responder ? responder(payload) : { ok: true, data: null });
      return socket;
    }),
    connect() {},
    disconnect() {},
  };

  return {
    socket: socket as unknown as SrClientSocket,
    emitted,
    /** respond to an emitted event's ack */
    respond(event: string, fn: (payload: unknown) => unknown) {
      acks.set(event, fn);
    },
    /** push a server→client event */
    serverEmit(event: string, payload: unknown) {
      for (const h of handlers.get(event) ?? []) h(payload);
    },
  };
}

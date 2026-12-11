import type { ApiErrorBody, ErrorCode } from '@sushi/shared';
import { announceUnlocks } from './unlocks';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: ErrorCode,
    message: string,
    public readonly fields?: Record<string, string>,
  ) {
    super(message);
  }
}

/**
 * Asks the user to type their password again; resolves true once the server accepted it. Set by
 * the control room while it is open (admin changes answer 403 CONFIRM_PASSWORD).
 */
export type PasswordConfirmer = () => Promise<boolean>;
let confirmer: PasswordConfirmer | null = null;

export function setPasswordConfirmer(fn: PasswordConfirmer | null) {
  confirmer = fn;
}

/** R10 – a request that takes longer than this is given up */
export const REQUEST_TIMEOUT_MS = 15_000;

/** a request; when the server wants the password again, asks for it and tries once more */
async function request<T>(
  method: string,
  path: string,
  body?: unknown,
  signal?: AbortSignal,
): Promise<T> {
  try {
    return await requestOnce<T>(method, path, body, signal);
  } catch (e) {
    if (!(e instanceof ApiError) || e.code !== 'CONFIRM_PASSWORD' || !confirmer) throw e;
    if (!(await confirmer())) throw e;
    return requestOnce<T>(method, path, body, signal);
  }
}

async function requestOnce<T>(
  method: string,
  path: string,
  body?: unknown,
  signal?: AbortSignal,
): Promise<T> {
  // one controller for both reasons to stop: our timeout and the caller's signal
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, REQUEST_TIMEOUT_MS);
  const cancel = () => controller.abort();
  if (signal?.aborted) controller.abort();
  signal?.addEventListener('abort', cancel);
  try {
    return await send<T>(method, path, body, controller.signal);
  } catch (e) {
    if (timedOut) {
      throw new ApiError(0, 'INTERNAL', 'The kitchen is taking too long. Try again.');
    }
    throw e;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', cancel);
  }
}

async function send<T>(
  method: string,
  path: string,
  body: unknown,
  signal: AbortSignal,
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      signal,
      method,
      credentials: 'same-origin',
      headers:
        body === undefined
          ? { Accept: 'application/json' }
          : {
              Accept: 'application/json',
              'Content-Type': 'application/json',
            },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (e) {
    if (signal.aborted) throw e;
    throw new ApiError(0, 'INTERNAL', 'Kitchen is offline. Check your connection.');
  }
  if (res.status === 204) return undefined as T;
  const data = (await res.json().catch(() => null)) as unknown;
  if (!res.ok) {
    const err = (data as ApiErrorBody | null)?.error;
    throw new ApiError(
      res.status,
      err?.code ?? 'INTERNAL',
      err?.message ?? 'Something went wrong in the kitchen.',
      err?.fields,
    );
  }
  // any saved result may come back with news of achievements
  if (method === 'POST') announceUnlocks((data as { unlocked?: unknown } | null)?.unlocked);
  return data as T;
}

export const apiGet = <T>(path: string, signal?: AbortSignal) =>
  request<T>('GET', path, undefined, signal);
export const apiPost = <T>(path: string, body: unknown = {}) => request<T>('POST', path, body);
export const apiPatch = <T>(path: string, body: unknown) => request<T>('PATCH', path, body);

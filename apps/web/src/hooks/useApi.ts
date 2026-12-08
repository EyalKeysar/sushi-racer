import { useCallback, useEffect, useState } from 'react';
import { ApiError, apiGet } from '../lib/api';

export interface ApiState<T> {
  data: T | null;
  error: ApiError | null;
  loading: boolean;
  reload: () => void;
}

/** GET a JSON resource for a non-race page (ARCH §15.2). `null` path = don't fetch. */
export function useApi<T>(path: string | null): ApiState<T> {
  const [result, setResult] = useState<{ path: string; data: T | null; error: ApiError | null }>();
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (path === null) return;
    let alive = true;
    const controller = new AbortController();
    apiGet<T>(path, controller.signal)
      .then((data) => alive && setResult({ path, data, error: null }))
      .catch((e: unknown) => {
        const error =
          e instanceof ApiError ? e : new ApiError(0, 'INTERNAL', 'Something went wrong');
        if (alive) setResult({ path, data: null, error });
      });
    return () => {
      alive = false;
      controller.abort(); // R10 – the page no longer needs it
    };
  }, [path, attempt]);

  const reload = useCallback(() => setAttempt((a) => a + 1), []);
  // results for another path are stale; a reload keeps showing the old data until it returns
  const current = result && result.path === path ? result : undefined;
  return {
    data: current?.data ?? null,
    error: current?.error ?? null,
    loading: path !== null && !current,
    reload,
  };
}

import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiPost, setPasswordConfirmer } from './api';

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
const needsPassword = () =>
  json(403, {
    error: { code: 'CONFIRM_PASSWORD', message: 'Type your password again to do that.' },
  });

afterEach(() => {
  setPasswordConfirmer(null);
  vi.unstubAllGlobals();
});

describe('a change that needs the password again', () => {
  it('asks for it and sends the change once more', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(needsPassword())
      .mockResolvedValueOnce(json(200, { ok: true }));
    vi.stubGlobal('fetch', fetch);
    const confirm = vi.fn().mockResolvedValue(true);
    setPasswordConfirmer(confirm);
    expect(await apiPost('/api/admin/settings', { a: 1 })).toEqual({ ok: true });
    expect(confirm).toHaveBeenCalledOnce();
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('gives up with the server’s message when the user cancels', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(needsPassword()));
    setPasswordConfirmer(() => Promise.resolve(false));
    await expect(apiPost('/api/admin/settings')).rejects.toMatchObject({
      code: 'CONFIRM_PASSWORD',
      message: 'Type your password again to do that.',
    });
  });

  it('is an ordinary error outside the control room', async () => {
    const fetch = vi.fn().mockResolvedValue(needsPassword());
    vi.stubGlobal('fetch', fetch);
    await expect(apiPost('/api/admin/settings')).rejects.toMatchObject({ status: 403 });
    expect(fetch).toHaveBeenCalledOnce();
  });
});

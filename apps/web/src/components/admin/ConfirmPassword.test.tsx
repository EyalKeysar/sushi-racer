import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { apiPost } from '../../lib/api';
import { ConfirmPasswordHost } from './ConfirmPassword';

const json = (status: number, body?: unknown) =>
  body === undefined
    ? new Response(null, { status })
    : new Response(JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json' },
      });

afterEach(() => vi.unstubAllGlobals());

describe('ConfirmPasswordHost', () => {
  it('asks for the password, confirms it, and the change goes through', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(json(403, { error: { code: 'CONFIRM_PASSWORD', message: 'Again' } }))
      .mockResolvedValueOnce(json(204))
      .mockResolvedValueOnce(json(200, { ok: true }));
    vi.stubGlobal('fetch', fetch);
    render(<ConfirmPasswordHost />);
    const change = apiPost('/api/admin/backup');
    const field = await screen.findByLabelText('Password');
    await userEvent.type(field, 'my-secret-pw');
    await userEvent.click(screen.getByRole('button', { name: 'Confirm' }));
    expect(await change).toEqual({ ok: true });
    expect(fetch.mock.calls[1]?.[0]).toBe('/api/auth/confirm');
    expect(JSON.parse(String(fetch.mock.calls[1]?.[1]?.body))).toEqual({
      password: 'my-secret-pw',
    });
  });

  it('shows a wrong password and lets the user cancel', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(json(403, { error: { code: 'CONFIRM_PASSWORD', message: 'Again' } }))
      .mockResolvedValueOnce(
        json(401, { error: { code: 'BAD_CREDENTIALS', message: 'That password is wrong' } }),
      );
    vi.stubGlobal('fetch', fetch);
    render(<ConfirmPasswordHost />);
    const change = apiPost('/api/admin/backup').catch((e: unknown) => e);
    await userEvent.type(await screen.findByLabelText('Password'), 'nope-nope');
    await userEvent.click(screen.getByRole('button', { name: 'Confirm' }));
    expect(await screen.findByText('That password is wrong')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(await change).toMatchObject({ code: 'CONFIRM_PASSWORD' });
  });
});

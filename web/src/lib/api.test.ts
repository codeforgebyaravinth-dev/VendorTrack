import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  apiFetch,
  clearStoredTokens,
  getStoredTokens,
  setStoredTokens,
} from './api';

describe('web api client', () => {
  afterEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('stores, reads, and clears tokens in localStorage', () => {
    setStoredTokens('acc-1', 'ref-1');
    expect(getStoredTokens()).toEqual({
      accessToken: 'acc-1',
      refreshToken: 'ref-1',
    });

    clearStoredTokens();
    expect(getStoredTokens()).toEqual({
      accessToken: null,
      refreshToken: null,
    });
  });

  it('attaches Bearer token and retries once after 401 refresh', async () => {
    setStoredTokens('expired-access', 'valid-refresh');

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response('{}', { status: 401 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ accessToken: 'new-access', refreshToken: 'new-refresh' }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ok: true }), { status: 200 }),
      );
    vi.stubGlobal('fetch', fetchMock);

    const data = await apiFetch<{ ok: boolean }>('/orders/summary');
    expect(data).toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(getStoredTokens()).toEqual({
      accessToken: 'new-access',
      refreshToken: 'new-refresh',
    });

    const retryHeaders = fetchMock.mock.calls[2][1]?.headers as Headers;
    expect(retryHeaders.get('Authorization')).toBe('Bearer new-access');
  });

  it('formats array validation error messages cleanly', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({ message: ['unitPrice must not be less than 0'] }),
          { status: 400 },
        ),
      ),
    );

    await expect(apiFetch('/purchases', { method: 'POST' })).rejects.toThrow(
      'unitPrice must not be less than 0',
    );
  });
});

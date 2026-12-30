import { expect, test, vi } from 'vitest';
import { z } from 'zod';
import { callApi } from '../src/shared/api';
import { CurrentUser } from '../src/features/auth/session';

const an = {
  id: '0198f3a0-0000-7000-8000-000000000001',
  email: 'an@example.test',
  fullName: 'An',
  roles: ['ADMIN'],
};

function reply(status: number, body?: unknown) {
  const response = new Response(body === undefined ? null : JSON.stringify(body), { status });
  const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(response);
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

test('returns the data and sends the body as JSON', async () => {
  const fetch = reply(200, an);
  const user = await callApi('/auth/login', CurrentUser, { method: 'POST', body: { email: 'a' } });
  expect(user).toEqual(an);
  expect(fetch).toHaveBeenCalledWith(
    '/api/v1/auth/login',
    expect.objectContaining({ method: 'POST', body: '{"email":"a"}' }),
  );
});

test('TC-N1-09 says which company a request is about', async () => {
  const fetch = reply(200, an);
  await callApi('/rooms', z.unknown(), { company: 'a', method: 'POST', body: {} });
  expect(fetch).toHaveBeenCalledWith(
    '/api/v1/rooms',
    expect.objectContaining({
      headers: { 'Company-Id': 'a', 'Content-Type': 'application/json' },
    }),
  );
});

test('passes on the error of the API', async () => {
  reply(429, {
    code: 'RATE_LIMITED',
    message: 'Chờ',
    details: { retryAfterSeconds: 90 },
    requestId: 'r1',
  });
  await expect(callApi('/auth/login', CurrentUser, { method: 'POST' })).rejects.toMatchObject({
    code: 'RATE_LIMITED',
    message: 'Chờ',
    details: { retryAfterSeconds: 90 },
    requestId: 'r1',
  });
});

test('reports a lost connection', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
  await expect(callApi('/users', z.unknown())).rejects.toMatchObject({ code: 'NETWORK' });
});

test('refuses data with a missing field', async () => {
  reply(200, { ...an, roles: undefined });
  await expect(callApi('/auth/me', CurrentUser)).rejects.toMatchObject({ code: 'INTERNAL_ERROR' });
});

test('refuses an error page that is not from the API', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(new Response('<html>502</html>', { status: 502 })),
  );
  await expect(callApi('/auth/me', CurrentUser)).rejects.toMatchObject({ code: 'INTERNAL_ERROR' });
});

test('does not read the content of a 204', async () => {
  reply(204);
  await expect(callApi('/auth/logout', z.void(), { method: 'POST' })).resolves.toBeUndefined();
});

import { MutationObserver } from '@tanstack/react-query';
import { beforeEach, expect, test, vi } from 'vitest';
import { fetchSession, sessionKey, type CurrentUser } from '../src/features/auth/session';
import { ApiFailure } from '../src/shared/api';
import { createQueryClient } from '../src/shared/query-client';

const an: CurrentUser = {
  id: '0198f3a0-0000-7000-8000-000000000001',
  email: 'an@example.test',
  fullName: 'An',
  roles: ['ADMIN'],
};
const binh: CurrentUser = { ...an, id: '0198f3a0-0000-7000-8000-000000000002', fullName: 'Bình' };
const signedOut = () => Promise.reject(new ApiFailure('UNAUTHENTICATED', 'Hết phiên'));

let client: ReturnType<typeof createQueryClient>;
beforeEach(() => {
  client = createQueryClient();
  client.setQueryData(sessionKey, an);
  client.setQueryData(['users', 1], ['private']);
});

const answer = (status: number, body: unknown) =>
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status })));

test('a query refused as signed out ends the session and drops loaded data', async () => {
  await expect(client.fetchQuery({ queryKey: ['users', 2], queryFn: signedOut })).rejects.toThrow();
  expect(client.getQueryData(sessionKey)).toBeNull();
  expect(client.getQueryData(['users', 1])).toBeUndefined();
});

test('a change refused as signed out ends the session too', async () => {
  await expect(new MutationObserver(client, { mutationFn: signedOut }).mutate()).rejects.toThrow();
  expect(client.getQueryData(sessionKey)).toBeNull();
  expect(client.getQueryData(['users', 1])).toBeUndefined();
});

test('a wrong password does not touch the session', async () => {
  const signIn = new MutationObserver(client, { mutationFn: signedOut, meta: { signIn: true } });
  await expect(signIn.mutate()).rejects.toThrow();
  expect(client.getQueryData(sessionKey)).toEqual(an);
});

test('another error keeps the session', async () => {
  const queryFn = () => Promise.reject(new ApiFailure('NETWORK', 'Mất mạng'));
  await expect(client.fetchQuery({ queryKey: ['x'], queryFn })).rejects.toThrow();
  expect(client.getQueryData(['users', 1])).toEqual(['private']);
});

test('not being signed in is an answer, not an error', async () => {
  answer(401, { code: 'UNAUTHENTICATED', message: 'x', details: {}, requestId: 'r' });
  await expect(fetchSession(client)).resolves.toBeNull();
  expect(client.getQueryData(['users', 1])).toBeUndefined();
});

test('another person signed in from a second tab: data of the first is dropped', async () => {
  answer(200, binh);
  await expect(fetchSession(client)).resolves.toEqual(binh);
  expect(client.getQueryData(['users', 1])).toBeUndefined();
});

test('the same person keeps the loaded data', async () => {
  answer(200, an);
  await fetchSession(client);
  expect(client.getQueryData(['users', 1])).toEqual(['private']);
});

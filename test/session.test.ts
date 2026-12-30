import { MutationObserver } from '@tanstack/react-query';
import { beforeEach, expect, test, vi } from 'vitest';
import {
  accountKey,
  fetchCompanies,
  fetchProfile,
  profileKey,
  type Company,
  type CurrentUser,
} from '../src/features/auth/session';
import { ApiFailure } from '../src/shared/api';
import { createAccountClient, createCompanyClient } from '../src/app/query-client';

const saoMai: Company = {
  id: '0198f3a0-0000-7000-8000-00000000000a',
  name: 'Sao Mai',
  unavailable: null,
};
const benXanh: Company = {
  ...saoMai,
  id: '0198f3a0-0000-7000-8000-00000000000b',
  name: 'Bến Xanh',
};
const an: CurrentUser = {
  id: '0198f3a0-0000-7000-8000-000000000001',
  email: 'an@example.test',
  fullName: 'An',
  roles: ['ADMIN'],
};
const binh: CurrentUser = { ...an, id: '0198f3a0-0000-7000-8000-000000000002', fullName: 'Bình' };
const signedOut = () => Promise.reject(new ApiFailure('UNAUTHENTICATED', 'Hết phiên'));

let account: ReturnType<typeof createAccountClient>;
let client: ReturnType<typeof createCompanyClient>;
beforeEach(() => {
  account = createAccountClient();
  account.setQueryData(accountKey, [saoMai, benXanh]);
  client = createCompanyClient(account, saoMai.id);
  client.setQueryData(profileKey, an);
  client.setQueryData(['users', 1], ['private']);
});

const answer = (status: number, body: unknown) => {
  const fetch = vi
    .fn<typeof globalThis.fetch>()
    .mockResolvedValue(new Response(JSON.stringify(body), { status }));
  vi.stubGlobal('fetch', fetch);
  return fetch;
};

test('a query refused as signed out ends the session', async () => {
  await expect(client.fetchQuery({ queryKey: ['users', 2], queryFn: signedOut })).rejects.toThrow();
  expect(account.getQueryData(accountKey)).toBeNull();
});

test('a change refused as signed out ends the session too', async () => {
  await expect(new MutationObserver(client, { mutationFn: signedOut }).mutate()).rejects.toThrow();
  expect(account.getQueryData(accountKey)).toBeNull();
});

test('signing out refused as signed out ends the session as well', async () => {
  await expect(new MutationObserver(account, { mutationFn: signedOut }).mutate()).rejects.toThrow();
  expect(account.getQueryData(accountKey)).toBeNull();
});

test('a wrong password does not touch the session', async () => {
  const signIn = new MutationObserver(account, { mutationFn: signedOut, meta: { signIn: true } });
  await expect(signIn.mutate()).rejects.toThrow();
  expect(account.getQueryData(accountKey)).toEqual([saoMai, benXanh]);
});

test('another error keeps the session and the company open', async () => {
  const queryFn = () => Promise.reject(new ApiFailure('NETWORK', 'Mất mạng'));
  await expect(client.fetchQuery({ queryKey: ['x'], queryFn })).rejects.toThrow();
  expect(client.getQueryData(['users', 1])).toEqual(['private']);
  expect(account.getQueryData(accountKey)).toEqual([saoMai, benXanh]);
});

test('TC-N1-15 a company that refuses is closed at once, the others stay open', async () => {
  const refused = new ApiFailure('COMPANY_UNAVAILABLE', 'Bị khóa', { reason: 'PERSON_LOCKED' });
  const queryFn = () => Promise.reject(refused);
  await expect(client.fetchQuery({ queryKey: ['x'], queryFn })).rejects.toThrow();
  expect(account.getQueryData(accountKey)).toEqual([
    { ...saoMai, unavailable: 'PERSON_LOCKED' },
    benXanh,
  ]);
});

test('TC-N1-18 what one company loaded is not there in the next', () => {
  const next = createCompanyClient(account, benXanh.id);
  expect(next.getQueryData(['users', 1])).toBeUndefined();
  expect(next.getQueryData(profileKey)).toBeUndefined();
});

test('not being signed in is an answer, not an error', async () => {
  answer(401, { code: 'UNAUTHENTICATED', message: 'x', details: {}, requestId: 'r' });
  await expect(fetchCompanies()).resolves.toBeNull();
});

test('the profile is asked for in one company', async () => {
  const fetch = answer(200, an);
  await expect(fetchProfile(client, saoMai.id)).resolves.toEqual(an);
  expect(fetch).toHaveBeenCalledWith(
    '/api/v1/auth/me',
    expect.objectContaining({ headers: { 'Company-Id': saoMai.id } }),
  );
});

test('another person signed in from a second tab: data of the first is dropped', async () => {
  answer(200, binh);
  await expect(fetchProfile(client, saoMai.id)).resolves.toEqual(binh);
  expect(client.getQueryData(['users', 1])).toBeUndefined();
});

test('the same person keeps the loaded data', async () => {
  answer(200, an);
  await fetchProfile(client, saoMai.id);
  expect(client.getQueryData(['users', 1])).toEqual(['private']);
});

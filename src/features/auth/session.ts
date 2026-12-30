import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { createContext, useContext } from 'react';
import { z } from 'zod';
import { ApiFailure, callApi } from '../../shared/api';
import type { paths } from '../../shared/api-types';
import { useCompany } from '../../shared/company';

type ApiUser = paths['/api/v1/auth/me']['get']['responses'][200]['content']['application/json'];
type ApiCompanies =
  paths['/api/v1/me/companies']['get']['responses'][200]['content']['application/json'];

export const Role = z.enum(['ADMIN', 'ORGANIZER', 'PARTICIPANT']);
export type Role = z.infer<typeof Role>;

/** Who somebody is in one company. */
export const CurrentUser = z.object({
  id: z.uuid(),
  email: z.string(),
  fullName: z.string(),
  roles: z.array(Role),
}) satisfies z.ZodType<ApiUser>;
export type CurrentUser = z.infer<typeof CurrentUser>;

/** Everyone but those who only attend. */
export const mayBook = (user: CurrentUser | null) =>
  user !== null && user.roles.some((role) => role !== 'PARTICIPANT');

const ClosedBecause = z.enum([
  'PERSON_PENDING',
  'PERSON_LOCKED',
  'PERSON_INACTIVE',
  'COMPANY_REJECTED',
  'COMPANY_SUSPENDED',
  'COMPANY_CLOSED',
]);
export type ClosedBecause = z.infer<typeof ClosedBecause>;

const Company = z.object({
  id: z.uuid(),
  name: z.string(),
  /** Why it cannot be opened now; `null` when it can. */
  unavailable: ClosedBecause.nullable(),
});
export type Company = z.infer<typeof Company>;
export const MyCompanies = z.object({ items: z.array(Company) }) satisfies z.ZodType<ApiCompanies>;

/**
 * What belongs to the signed-in account: its companies, or `null` when signed out. What belongs to
 * one company is kept apart, in a client that is thrown away when that company is left.
 */
export const accountKey = ['companies'] as const;
const AccountClient = createContext<QueryClient | null>(null);
export const AccountClientProvider = AccountClient.Provider;

export function useAccountClient(): QueryClient {
  const nearest = useQueryClient();
  return useContext(AccountClient) ?? nearest;
}

export function endSession(account: QueryClient): void {
  account.setQueryData(accountKey, null);
}

export async function startSession(account: QueryClient, companies: Company[]): Promise<void> {
  // An older check still on its way would overwrite the person who just signed in.
  await account.cancelQueries({ queryKey: accountKey });
  account.setQueryData(accountKey, companies);
}

/** `null` when the error is not about the company. */
export function closedBecause(error: unknown): ClosedBecause | null {
  if (!(error instanceof ApiFailure) || error.code !== 'COMPANY_UNAVAILABLE') return null;
  return ClosedBecause.safeParse(error.details.reason).data ?? null;
}

export function closeCompany(account: QueryClient, id: string, reason: ClosedBecause): void {
  account.setQueryData<Company[] | null>(accountKey, (companies) =>
    companies?.map((company) =>
      company.id === id ? { ...company, unavailable: reason } : company,
    ),
  );
}

export async function fetchCompanies(): Promise<Company[] | null> {
  try {
    return (await callApi('/me/companies', MyCompanies)).items;
  } catch (error) {
    if (error instanceof ApiFailure && error.code === 'UNAUTHENTICATED') return null;
    throw error;
  }
}

export function useAccount() {
  const { data, isPending, error, refetch } = useQuery(
    { queryKey: accountKey, queryFn: fetchCompanies },
    useAccountClient(),
  );
  // With a known answer, a failed re-check (no network) is not a reason to hide the page.
  return { companies: data ?? null, isPending, error: data === undefined ? error : null, refetch };
}

export const profileKey = ['me'] as const;

export async function fetchProfile(client: QueryClient, company: string): Promise<CurrentUser> {
  const user = await callApi('/auth/me', CurrentUser, { company });
  // Another tab may have signed in as someone else, who must not see what was loaded before.
  const before = client.getQueryData<CurrentUser>(profileKey);
  if (before && before.id !== user.id) {
    client.removeQueries({ predicate: (query) => query.queryKey[0] !== profileKey[0] });
  }
  return user;
}

/** Who is signed in, in the company of this page. */
export function useSession() {
  const client = useQueryClient();
  const { company } = useCompany();
  const { data, error, refetch } = useQuery({
    queryKey: profileKey,
    queryFn: () => fetchProfile(client, company),
  });
  return { user: data ?? null, error: data === undefined ? error : null, refetch };
}

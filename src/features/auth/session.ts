import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { ApiFailure, callApi } from '../../shared/api';
import type { paths } from '../../shared/api-types';

type ApiUser = paths['/api/v1/auth/me']['get']['responses'][200]['content']['application/json'];

export const Role = z.enum(['ADMIN', 'ORGANIZER', 'PARTICIPANT']);
export type Role = z.infer<typeof Role>;

export const CurrentUser = z.object({
  id: z.uuid(),
  email: z.string(),
  fullName: z.string(),
  roles: z.array(Role),
}) satisfies z.ZodType<ApiUser>;
export type CurrentUser = z.infer<typeof CurrentUser>;

export const sessionKey = ['session'] as const;

/** Data loaded for one person must never be shown to the next. */
const dropLoadedData = (client: QueryClient) =>
  client.removeQueries({ predicate: (query) => query.queryKey[0] !== sessionKey[0] });

export function endSession(client: QueryClient): void {
  client.setQueryData(sessionKey, null);
  dropLoadedData(client);
}

export async function startSession(client: QueryClient, user: CurrentUser): Promise<void> {
  // An older check still on its way would overwrite the person who just signed in.
  await client.cancelQueries({ queryKey: sessionKey });
  dropLoadedData(client);
  client.setQueryData(sessionKey, user);
}

export async function fetchSession(client: QueryClient): Promise<CurrentUser | null> {
  const user = await callApi('/auth/me', CurrentUser).catch((error: unknown) => {
    if (error instanceof ApiFailure && error.code === 'UNAUTHENTICATED') return null;
    throw error;
  });
  // Another tab may have signed out, or signed in as someone else.
  const before = client.getQueryData<CurrentUser | null>(sessionKey);
  if (before && before.id !== user?.id) dropLoadedData(client);
  return user;
}

export function useSession() {
  const client = useQueryClient();
  const { data, isPending, error, refetch } = useQuery({
    queryKey: sessionKey,
    queryFn: () => fetchSession(client),
  });
  // With a known user, a failed re-check (no network) is not a reason to hide the page.
  return { user: data ?? null, isPending, error: data === undefined ? error : null, refetch };
}

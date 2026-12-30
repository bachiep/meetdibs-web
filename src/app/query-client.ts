import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';
import { closeCompany, closedBecause, endSession } from '../features/auth/session';
import { ApiFailure } from '../shared/api';

const isSignedOut = (error: unknown) =>
  error instanceof ApiFailure && error.code === 'UNAUTHENTICATED';

const createClient = (onError: (error: unknown) => void) =>
  new QueryClient({
    defaultOptions: {
      // 'always': when offline, fail at once and say so instead of waiting silently.
      queries: { retry: false, networkMode: 'always' },
      mutations: { networkMode: 'always' },
    },
    queryCache: new QueryCache({ onError }),
    mutationCache: new MutationCache({
      onError: (error, _input, _result, mutation) => {
        // When signing in, "signed out" means a wrong password.
        if (!mutation.meta?.signIn) onError(error);
      },
    }),
  });

export function createAccountClient(): QueryClient {
  const account: QueryClient = createClient((error) => {
    if (isSignedOut(error)) endSession(account);
  });
  return account;
}

/** Holds what one company shows. Another company gets another client, so nothing can mix. */
export const createCompanyClient = (account: QueryClient, company: string): QueryClient =>
  createClient((error) => {
    if (isSignedOut(error)) endSession(account);
    const reason = closedBecause(error);
    if (reason) closeCompany(account, company, reason);
  });

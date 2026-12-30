import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';
import { endSession } from '../features/auth/session';
import { ApiFailure } from '../shared/api';

const isSignedOut = (error: unknown) =>
  error instanceof ApiFailure && error.code === 'UNAUTHENTICATED';

export function createQueryClient(): QueryClient {
  const client: QueryClient = new QueryClient({
    defaultOptions: {
      // 'always': when offline, fail at once and say so instead of waiting silently.
      queries: { retry: false, networkMode: 'always' },
      mutations: { networkMode: 'always' },
    },
    queryCache: new QueryCache({
      onError: (error) => {
        if (isSignedOut(error)) endSession(client);
      },
    }),
    mutationCache: new MutationCache({
      onError: (error, _input, _result, mutation) => {
        // When signing in, the same code means a wrong password.
        if (isSignedOut(error) && !mutation.meta?.signIn) endSession(client);
      },
    }),
  });
  return client;
}

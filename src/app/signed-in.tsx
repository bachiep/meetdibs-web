import { Navigate, Outlet, useLocation } from 'react-router';
import { useAccount } from '../features/auth/session';
import { LoadFailed, Loading } from '../shared/ui/page';
import styles from './layout.module.css';

/** Everything inside needs a signed-in user. The API enforces it; this only picks what to show. */
export function SignedIn() {
  const { companies, isPending, error, refetch } = useAccount();
  const location = useLocation();

  if (isPending || error) {
    return (
      <main className={styles.main}>
        {error ? <LoadFailed error={error} onRetry={() => void refetch()} /> : <Loading />}
      </main>
    );
  }
  if (!companies) {
    const { isLeaving } = (location.state ?? {}) as { isLeaving?: boolean };
    const next = encodeURIComponent(location.pathname + location.search);
    // What stands after `#`, such as the code of a room, stays there: that part is never sent.
    const to = isLeaving ? '/login' : `/login?next=${next}${location.hash}`;
    return <Navigate to={to} replace />;
  }
  return <Outlet />;
}

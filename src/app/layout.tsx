import { Link, Navigate, NavLink, Outlet, useLocation } from 'react-router';
import { useSession } from '../features/auth/session';
import { LoadFailed, Loading } from '../shared/ui/page';
import styles from './layout.module.css';

/** Everything inside needs a signed-in user. The API enforces it; this only picks what to show. */
export function Layout() {
  const { user, isPending, error, refetch } = useSession();
  const location = useLocation();

  if (isPending || error) {
    return (
      <main className={styles.main}>
        {error ? <LoadFailed error={error} onRetry={() => void refetch()} /> : <Loading />}
      </main>
    );
  }
  if (!user) {
    const { isLeaving } = (location.state ?? {}) as { isLeaving?: boolean };
    const next = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={isLeaving ? '/login' : `/login?next=${next}`} replace />;
  }

  return (
    <>
      <header className={styles.top}>
        <Link to="/" className={styles.brand}>
          MeetDibs
        </Link>
        <nav aria-label="Chính" className={styles.nav}>
          <NavLink to="/rooms">Phòng</NavLink>
          {user.roles.includes('ADMIN') && <NavLink to="/equipment">Thiết bị</NavLink>}
          {user.roles.includes('ADMIN') && <NavLink to="/users">Người dùng</NavLink>}
          <NavLink to="/account">Tài khoản</NavLink>
        </nav>
      </header>
      <main className={styles.main}>
        <Outlet />
      </main>
    </>
  );
}

import { Fragment } from 'react';
import { Link, Navigate, Outlet, useLocation } from 'react-router';
import { useSession } from '../features/auth/session';
import { Logo } from '../shared/ui/logo';
import { LoadFailed, Loading } from '../shared/ui/page';
import styles from './layout.module.css';
import { account, findRoom, manage, managed, placeOf, rooms, type Place } from './places';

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

  const isAdmin = user.roles.includes('ADMIN');
  const own = isAdmin ? managed : [rooms];
  const here = placeOf([findRoom, ...own, manage, account], location.pathname);
  const link = ({ to, label, Icon }: Place, look?: string) => (
    <Link to={to} className={look} aria-current={here?.to === to ? 'page' : undefined}>
      <Icon />
      {label}
    </Link>
  );

  return (
    <div className={styles.app}>
      <header className={styles.rail}>
        <Link to="/" className={styles.logo} aria-label="MeetDibs">
          <Logo />
        </Link>
        <nav aria-label="Chính">
          {link(findRoom)}
          {own.map((place) => (
            <Fragment key={place.to}>
              {link(place, isAdmin ? styles.onComputer : undefined)}
            </Fragment>
          ))}
          {isAdmin && (
            <Link
              to={manage.to}
              className={styles.onPhone}
              // "true": a page inside this group, not the group's own page.
              aria-current={here === manage ? 'page' : here && managed.includes(here)}
            >
              <manage.Icon />
              {manage.label}
            </Link>
          )}
          {link(account, styles.last)}
        </nav>
      </header>
      <main className={styles.main}>
        <Outlet />
      </main>
    </div>
  );
}

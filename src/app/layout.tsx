import { Moon, Sun } from 'lucide-react';
import { Fragment } from 'react';
import { Link, Navigate, Outlet, useLocation } from 'react-router';
import { useSession } from '../features/auth/session';
import { useTheme } from '../shared/theme';
import { Button } from '../shared/ui/button';
import { Logo } from '../shared/ui/logo';
import { LoadFailed, Loading } from '../shared/ui/page';
import { Slider } from '../shared/ui/slider';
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
    <Link
      viewTransition
      to={to}
      title={label}
      className={look}
      aria-current={here?.to === to ? 'page' : undefined}
    >
      <Icon />
      <span>{label}</span>
    </Link>
  );

  return (
    <div className={styles.app}>
      <header className={styles.side}>
        <Link viewTransition to="/" className={styles.logo}>
          <Logo />
          <span>MeetDibs</span>
        </Link>
        <nav aria-label="Chính">
          <Slider className={styles.pill} />
          {link(findRoom)}
          {isAdmin && (
            <p className={styles.group}>
              <span>{manage.label}</span>
            </p>
          )}
          {own.map((place) => (
            <Fragment key={place.to}>
              {link(place, isAdmin ? styles.onComputer : undefined)}
            </Fragment>
          ))}
          {isAdmin && (
            <Link
              viewTransition
              to={manage.to}
              className={styles.onPhone}
              // "true": a page inside this group, not the group's own page.
              aria-current={here === manage ? 'page' : here && managed.includes(here)}
            >
              <manage.Icon />
              <span>{manage.label}</span>
            </Link>
          )}
          {link(account, styles.last)}
        </nav>
        <ThemeButton />
      </header>
      <main className={styles.main}>
        <Outlet />
      </main>
    </div>
  );
}

/** On a phone the choice is on the account page, because the bar has no room for it. */
function ThemeButton() {
  const [theme, setTheme] = useTheme();
  const isDark = theme === 'dark';
  return (
    <div className={styles.theme}>
      <Button
        kind="icon"
        aria-label={isDark ? 'Bật nền sáng' : 'Bật nền tối'}
        onClick={() => setTheme(isDark ? 'light' : 'dark')}
      >
        {isDark ? <Sun /> : <Moon />}
      </Button>
    </div>
  );
}

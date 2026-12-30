import { Moon, Sun } from 'lucide-react';
import { Fragment } from 'react';
import { Link, Outlet, useLocation } from 'react-router';
import { useSession, type Company } from '../features/auth/session';
import { useCompany } from '../shared/company';
import { useTheme } from '../shared/theme';
import { Button } from '../shared/ui/button';
import { Logo } from '../shared/ui/logo';
import { LoadFailed, Loading } from '../shared/ui/page';
import { Slider } from '../shared/ui/slider';
import { CompanySwitcher } from './company-switcher';
import styles from './layout.module.css';
import {
  account,
  findRoom,
  manage,
  managed,
  myMeetings,
  placeOf,
  today,
  type Place,
} from './places';

/** The frame around every page of one company. */
export function Layout({ company, companies }: { company: Company; companies: Company[] }) {
  const { user, error, refetch } = useSession();
  const { inCompany } = useCompany();
  const { pathname } = useLocation();

  const isAdmin = user?.roles.includes('ADMIN') ?? false;
  const own = isAdmin ? managed : [];
  const everyone = [today, findRoom, myMeetings];
  const here = placeOf([...everyone, ...own, manage, account], inCompany(''), pathname);
  const link = ({ to, label, Icon }: Place, look?: string) => (
    <Link
      viewTransition
      to={inCompany(to)}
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
        <Link viewTransition to={inCompany('/')} className={styles.logo}>
          <Logo />
          <span>MeetDibs</span>
        </Link>
        {/* One of the two is shown: in the column, or above the page on a phone. */}
        <div className={styles.sideCompany}>
          <CompanySwitcher company={company} companies={companies} />
        </div>
        {user && (
          <nav aria-label="Chính">
            <Slider className={styles.pill} />
            {everyone.map((place) => (
              <Fragment key={place.to}>{link(place)}</Fragment>
            ))}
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
                to={inCompany(manage.to)}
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
        )}
        <ThemeButton />
      </header>
      <main className={styles.main}>
        <div className={styles.topCompany}>
          <CompanySwitcher company={company} companies={companies} />
        </div>
        {user ? (
          <Outlet />
        ) : error ? (
          <LoadFailed error={error} onRetry={() => void refetch()} />
        ) : (
          <Loading />
        )}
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

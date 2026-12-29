import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router';
import { PageTitle } from '../shared/ui/page';
import styles from './manage-page.module.css';
import { manage, managed } from './places';

/** The administrator's pages, for the phone menu, which has room for one entry only. */
export function ManagePage() {
  return (
    <section className={styles.page}>
      <PageTitle>{manage.label}</PageTitle>
      <nav aria-label={manage.label} className={styles.links}>
        {managed.map(({ to, label, Icon }) => (
          <Link key={to} viewTransition to={to}>
            <Icon />
            {label}
            <ChevronRight />
          </Link>
        ))}
      </nav>
    </section>
  );
}

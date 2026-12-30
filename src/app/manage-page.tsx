import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router';
import { useCompany } from '../shared/company';
import { PageTitle } from '../shared/ui/page';
import styles from './manage-page.module.css';
import { manage, managed } from './places';

/** The administrator's pages, for the phone menu, which has room for one entry only. */
export function ManagePage() {
  const { inCompany } = useCompany();
  return (
    <section className={styles.page}>
      <PageTitle>{manage.label}</PageTitle>
      <nav aria-label={manage.label} className={styles.links}>
        {managed.map(({ to, label, Icon }) => (
          <Link key={to} viewTransition to={inCompany(to)}>
            <Icon />
            {label}
            <ChevronRight />
          </Link>
        ))}
      </nav>
    </section>
  );
}

import { useQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useCompany } from '../../shared/company';
import { LoadFailed, Loading } from '../../shared/ui/page';
import { readRules, rulesKey } from './rules-api';
import styles from './rules.module.css';

/** The rules everyone follows, numbered. */
export function HouseRules({ action }: { action?: ReactNode }) {
  const { company } = useCompany();
  const rules = useQuery({ queryKey: rulesKey, queryFn: () => readRules(company) });
  return (
    <section className={styles.part} aria-busy={rules.isPending}>
      <header className={styles.head}>
        <h2>Nội quy phòng họp</h2>
        {rules.data && action}
      </header>
      {rules.data ? (
        <ol className={styles.rules}>
          {rules.data.content
            .split('\n')
            .filter((rule) => rule.trim())
            .map((rule, i) => (
              <li key={i}>{rule}</li>
            ))}
        </ol>
      ) : rules.error ? (
        <LoadFailed error={rules.error} onRetry={() => void rules.refetch()} />
      ) : (
        // Beside other content: loading it must not be announced as the page's own status.
        <div aria-hidden>
          <Loading />
        </div>
      )}
    </section>
  );
}

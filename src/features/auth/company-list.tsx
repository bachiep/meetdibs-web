import { ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { companyPath } from '../../shared/company';
import styles from './company-list.module.css';
import type { ClosedBecause, Company } from './session';

const reasons: Record<ClosedBecause, (company: string) => string> = {
  PERSON_PENDING: (company) => `Bạn chưa được kích hoạt ở ${company}`,
  PERSON_LOCKED: (company) => `Bạn đang bị khóa ở ${company}`,
  PERSON_INACTIVE: (company) => `Bạn không còn làm việc ở ${company}`,
  COMPANY_REJECTED: (company) => `${company} chưa được duyệt`,
  COMPANY_SUSPENDED: (company) => `${company} đang tạm khóa`,
  COMPANY_CLOSED: (company) => `${company} đã đóng`,
};
export const whyClosed = (reason: ClosedBecause, company: string) => reasons[reason](company);

/** Up to two letters; what every company name starts with says nothing. */
const letters = (name: string) =>
  name
    .replace(/^Công ty\s+(Cổ phần|TNHH)?\s*/i, '')
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join('');

export const CompanyMark = ({ name }: { name: string }) => (
  <span className={styles.mark} aria-hidden="true">
    {letters(name)}
  </span>
);

interface CompanyListProps {
  companies: Company[];
  /** The one that is open now. */
  here?: string;
  /** Shown at the end of the open one. */
  mark?: ReactNode;
  /** Where to land in the company. */
  path?: string;
  /** Called when the one that is already open is picked. */
  onStay?: () => void;
  /** Without lines around it, inside something that already has an edge. */
  isBare?: boolean;
}

export const CompanyList = ({
  companies,
  here,
  mark,
  path = '/book',
  onStay,
  isBare = false,
}: CompanyListProps) => (
  <ul className={isBare ? styles.bare : styles.list}>
    {companies.map(({ id, name, unavailable }) => (
      <li key={id}>
        {unavailable ? (
          <div className={`${styles.company} ${styles.closed}`}>
            <CompanyMark name={name} />
            <span>
              <b>{name}</b>
              <span>{capital(whyClosed(unavailable, 'công ty này'))}</span>
            </span>
          </div>
        ) : (
          <Link
            to={companyPath(id, path)}
            className={styles.company}
            aria-current={id === here ? 'true' : undefined}
            onClick={(event) => {
              if (id !== here || !onStay) return;
              event.preventDefault();
              onStay();
            }}
          >
            <CompanyMark name={name} />
            <span>
              <b>{name}</b>
            </span>
            {id === here ? mark : !isBare && <ChevronRight />}
          </Link>
        )}
      </li>
    ))}
  </ul>
);

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

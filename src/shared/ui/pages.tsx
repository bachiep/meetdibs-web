import { useSearchParams } from 'react-router';
import { ButtonLink } from './button';
import styles from './pages.module.css';

const MAX_PAGE = 10_000;

/** The page number from the address; anything unusable means the first page. */
export function readPage(value: string | null): number {
  const page = Number(value ?? 1);
  return Number.isInteger(page) && page >= 1 && page <= MAX_PAGE ? page : 1;
}

interface PagesProps {
  page: number;
  total: number;
  pageSize: number;
}

/** Links to the other pages; whatever else the address asks for stays. */
export function Pages({ page, total, pageSize }: PagesProps) {
  const [search] = useSearchParams();
  const last = Math.max(1, Math.ceil(total / pageSize));
  if (last === 1 || page > last) return null;
  const to = (other: number) => {
    const next = new URLSearchParams(search);
    next.set('page', String(other));
    return `?${next}`;
  };
  return (
    <nav aria-label="Phân trang" className={styles.pages}>
      {page > 1 && <ButtonLink to={to(page - 1)}>Trang trước</ButtonLink>}
      <span>
        Trang {page}/{last}
      </span>
      {page < last && <ButtonLink to={to(page + 1)}>Trang sau</ButtonLink>}
    </nav>
  );
}

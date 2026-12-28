import { ButtonLink } from './button';
import styles from './pages.module.css';

const MAX_PAGE = 10_000;

/** The page number from the address; anything unusable means the first page. */
export function readPage(value: string | null): number {
  const page = Number(value ?? 1);
  return Number.isInteger(page) && page >= 1 && page <= MAX_PAGE ? page : 1;
}

interface PagesProps {
  path: string;
  page: number;
  total: number;
  pageSize: number;
}

export function Pages({ path, page, total, pageSize }: PagesProps) {
  const last = Math.max(1, Math.ceil(total / pageSize));
  if (last === 1 || page > last) return null;
  return (
    <nav aria-label="Phân trang" className={styles.pages}>
      {page > 1 && <ButtonLink to={`${path}?page=${page - 1}`}>Trang trước</ButtonLink>}
      <span>
        Trang {page}/{last}
      </span>
      {page < last && <ButtonLink to={`${path}?page=${page + 1}`}>Trang sau</ButtonLink>}
    </nav>
  );
}

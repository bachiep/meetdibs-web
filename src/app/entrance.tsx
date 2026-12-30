import { Navigate, useLocation } from 'react-router';
import { CompanyList } from '../features/auth/company-list';
import { useAccount } from '../features/auth/session';
import { companyPath } from '../shared/company';
import { lastCompany } from '../shared/last-company';
import { PageTitle } from '../shared/ui/page';
import styles from './company-messages.module.css';
import { Alone, NoCompany } from './company-messages';
import { findRoom } from './places';

/** An address without a company: the home page, or a link from before companies existed. */
export function Entrance() {
  const companies = useAccount().companies ?? [];
  const { pathname, search } = useLocation();
  const isHome = pathname === '/';
  const path = isHome ? findRoom.to : pathname + search;

  if (companies.length === 0) return <NoCompany />;
  // An old link does not say which company it meant, so with several of them people choose.
  const open =
    companies.length === 1
      ? companies[0]
      : isHome && companies.find(({ id, unavailable }) => !unavailable && id === lastCompany());
  if (open) return <Navigate to={companyPath(open.id, path)} replace />;
  return (
    <Alone>
      <PageTitle>Chọn công ty</PageTitle>
      <CompanyList companies={companies} path={path} />
      <p className={styles.hint}>Lần sau trên máy này, MeetDibs mở thẳng công ty dùng gần nhất.</p>
    </Alone>
  );
}

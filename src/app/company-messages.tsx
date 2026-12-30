import type { ReactNode } from 'react';
import { CompanyList, whyClosed } from '../features/auth/company-list';
import type { ClosedBecause, Company } from '../features/auth/session';
import { SignOutButtons } from '../features/auth/sign-out-buttons';
import { Logo } from '../shared/ui/logo';
import { PageTitle } from '../shared/ui/page';
import styles from './company-messages.module.css';

/** A page outside every company, so without a menu. */
export const Alone = ({ children }: { children: ReactNode }) => (
  <main className={styles.alone}>
    <div>
      <p className={styles.brand}>
        <Logo />
        MeetDibs
      </p>
      {children}
      <SignOutButtons />
    </div>
  </main>
);

export const NoCompany = () => (
  <Alone>
    <PageTitle>Bạn chưa thuộc công ty nào</PageTitle>
    <p>Nhờ quản trị viên thêm bạn bằng đúng email vừa đăng nhập, rồi tải lại trang này.</p>
  </Alone>
);

export const NoSuchCompany = ({ companies }: { companies: Company[] }) => (
  <Alone>
    <PageTitle>Không tìm thấy công ty</PageTitle>
    <p>Đường dẫn sai hoặc bạn không thuộc công ty này.</p>
    <h2>Công ty của bạn</h2>
    <CompanyList companies={companies} />
  </Alone>
);

interface ClosedCompanyProps {
  company: Company;
  reason: ClosedBecause;
  companies: Company[];
}

export function ClosedCompany({ company, reason, companies }: ClosedCompanyProps) {
  const others = companies.filter(({ unavailable }) => !unavailable);
  return (
    <Alone>
      <PageTitle>Không mở được công ty này</PageTitle>
      <p>
        <span>{whyClosed(reason, company.name)}.</span> Liên hệ quản trị viên của công ty đó để biết
        thêm.
      </p>
      {others.length > 0 && (
        <>
          <h2>Công ty khác của bạn</h2>
          <CompanyList companies={others} />
        </>
      )}
    </Alone>
  );
}

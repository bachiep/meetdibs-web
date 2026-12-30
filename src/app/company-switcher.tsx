import { Check, ChevronsUpDown } from 'lucide-react';
import { useId, useRef } from 'react';
import { CompanyList, CompanyMark } from '../features/auth/company-list';
import type { Company } from '../features/auth/session';
import styles from './company-switcher.module.css';

/** Which company is open. Somebody with several of them changes to another one here. */
export function CompanySwitcher({
  company,
  companies,
}: {
  company: Company;
  companies: Company[];
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const name = <span className={styles.name}>{company.name}</span>;
  if (companies.length === 1) {
    return (
      <p className={styles.here} title={company.name}>
        <CompanyMark name={company.name} />
        {name}
      </p>
    );
  }
  const close = () => dialog.current?.close();
  return (
    <>
      <button
        type="button"
        className={styles.here}
        title={company.name}
        aria-haspopup="dialog"
        aria-label={`Đang ở ${company.name}. Đổi công ty`}
        onClick={() => dialog.current?.showModal()}
      >
        <CompanyMark name={company.name} />
        {name}
        <ChevronsUpDown />
      </button>
      <dialog
        ref={dialog}
        className={styles.dialog}
        aria-labelledby={titleId}
        // The area around the list belongs to the dialog itself.
        onClick={(event) => event.target === event.currentTarget && close()}
      >
        <h2 id={titleId}>Đổi công ty</h2>
        <CompanyList
          isBare
          companies={companies}
          here={company.id}
          mark={<Check />}
          onStay={close}
        />
      </dialog>
    </>
  );
}

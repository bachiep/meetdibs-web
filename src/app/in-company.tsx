import { QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { AccountClientProvider, useAccount, type Company } from '../features/auth/session';
import { useCompany } from '../shared/company';
import { rememberCompany } from '../shared/last-company';
import { ClosedCompany, NoCompany, NoSuchCompany } from './company-messages';
import { Layout } from './layout';
import { createCompanyClient } from './query-client';

/** Every page of the company in the address, or why it cannot be opened. */
export function InCompany() {
  const { company: id } = useCompany();
  const companies = useAccount().companies ?? [];
  const company = companies.find((one) => one.id === id);

  if (companies.length === 0) return <NoCompany />;
  if (!company) return <NoSuchCompany companies={companies} />;
  if (company.unavailable) {
    return <ClosedCompany company={company} reason={company.unavailable} companies={companies} />;
  }
  // With the key, another company starts from nothing: no page, form or loaded data is kept.
  return <OpenCompany key={id} company={company} companies={companies} />;
}

function OpenCompany({ company, companies }: { company: Company; companies: Company[] }) {
  const account = useQueryClient();
  const [client] = useState(() => createCompanyClient(account, company.id));
  useEffect(() => rememberCompany(company.id), [company.id]);
  return (
    <AccountClientProvider value={account}>
      <QueryClientProvider client={client}>
        <Layout company={company} companies={companies} />
      </QueryClientProvider>
    </AccountClientProvider>
  );
}

import { useParams } from 'react-router';

export const companyPath = (company: string, path: string) => `/c/${company}${path}`;

/** The company this page is about. It is in the address, so each tab keeps its own. */
export function useCompany() {
  const { companyId } = useParams();
  if (companyId === undefined) throw new Error('This page is not inside a company');
  return { company: companyId, inCompany: (path: string) => companyPath(companyId, path) };
}

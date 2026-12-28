import type { ReactNode } from 'react';
import { useSession, type Role } from '../features/auth/session';
import { NoAccess } from './messages';

export function RequireRole({ role, children }: { role: Role; children: ReactNode }) {
  const { user } = useSession();
  return user?.roles.includes(role) ? children : <NoAccess />;
}

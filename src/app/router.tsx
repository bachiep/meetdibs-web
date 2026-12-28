import { createBrowserRouter, Navigate } from 'react-router';
import { AccountPage } from '../features/auth/account-page';
import { LoginPage } from '../features/auth/login-page';
import { useSession } from '../features/auth/session';
import { UsersPage } from '../features/users/users-page';
import { Layout } from './layout';
import { Broken, NotFound } from './messages';
import { RequireRole } from './require-role';

function Home() {
  const { user } = useSession();
  return <Navigate to={user?.roles.includes('ADMIN') ? '/users' : '/account'} replace />;
}

export const router = createBrowserRouter([
  {
    ErrorBoundary: Broken,
    children: [
      { path: '/login', Component: LoginPage },
      {
        Component: Layout,
        children: [
          { index: true, Component: Home },
          { path: '/account', Component: AccountPage },
          {
            path: '/users',
            element: (
              <RequireRole role="ADMIN">
                <UsersPage />
              </RequireRole>
            ),
          },
          { path: '*', Component: NotFound },
        ],
      },
    ],
  },
]);

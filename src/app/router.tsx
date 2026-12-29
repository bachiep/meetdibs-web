import { createBrowserRouter, Navigate } from 'react-router';
import { AccountPage } from '../features/auth/account-page';
import { LoginPage } from '../features/auth/login-page';
import { useSession } from '../features/auth/session';
import { EquipmentPage } from '../features/equipment/equipment-page';
import { FindRoomPage } from '../features/find-room/find-room-page';
import { EditRoomPage, NewRoomPage } from '../features/rooms/room-form';
import { RoomPage } from '../features/rooms/room-page';
import { RoomsPage } from '../features/rooms/rooms-page';
import { UsersPage } from '../features/users/users-page';
import { Layout } from './layout';
import { ManagePage } from './manage-page';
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
          { path: '/rooms', Component: RoomsPage },
          { path: '/rooms/find', Component: FindRoomPage },
          { path: '/rooms/:id', Component: RoomPage },
          {
            path: '/rooms/new',
            element: (
              <RequireRole role="ADMIN">
                <NewRoomPage />
              </RequireRole>
            ),
          },
          {
            path: '/rooms/:id/edit',
            element: (
              <RequireRole role="ADMIN">
                <EditRoomPage />
              </RequireRole>
            ),
          },
          {
            path: '/equipment',
            element: (
              <RequireRole role="ADMIN">
                <EquipmentPage />
              </RequireRole>
            ),
          },
          {
            path: '/users',
            element: (
              <RequireRole role="ADMIN">
                <UsersPage />
              </RequireRole>
            ),
          },
          {
            path: '/manage',
            element: (
              <RequireRole role="ADMIN">
                <ManagePage />
              </RequireRole>
            ),
          },
          { path: '*', Component: NotFound },
        ],
      },
    ],
  },
]);

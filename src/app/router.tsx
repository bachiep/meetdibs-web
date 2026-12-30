import { createBrowserRouter, Navigate, useLocation } from 'react-router';
import { AccountPage } from '../features/auth/account-page';
import { LoginPage } from '../features/auth/login-page';
import { EquipmentPage } from '../features/equipment/equipment-page';
import { BookPage } from '../features/booking/book-page';
import { useSession } from '../features/auth/session';
import { EditRoomPage, NewRoomPage } from '../features/rooms/room-form';
import { RoomPage } from '../features/rooms/room-page';
import { RoomsPage } from '../features/rooms/rooms-page';
import { RulesPage } from '../features/rules/rules-page';
import { UsersPage } from '../features/users/users-page';
import { Layout } from './layout';
import { ManagePage } from './manage-page';
import { Broken, NotFound } from './messages';
import { findRoom } from './places';
import { RequireRole } from './require-role';

function LegacyRooms() {
  const { user } = useSession();
  const { pathname, search } = useLocation();
  return pathname === '/rooms' && user?.roles.includes('ADMIN') ? (
    <RoomsPage />
  ) : (
    <Navigate replace to={findRoom.to + search} />
  );
}

export const router = createBrowserRouter([
  {
    ErrorBoundary: Broken,
    children: [
      { path: '/login', Component: LoginPage },
      {
        Component: Layout,
        children: [
          { index: true, element: <Navigate to={findRoom.to} replace /> },
          { path: '/account', Component: AccountPage },
          { path: '/rooms', Component: LegacyRooms },
          { path: '/rooms/find', Component: LegacyRooms },
          { path: findRoom.to, Component: BookPage },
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
            path: '/rules',
            element: (
              <RequireRole role="ADMIN">
                <RulesPage />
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

import { createBrowserRouter, Navigate, useLocation, useParams } from 'react-router';
import { AccountPage } from '../features/auth/account-page';
import { ForgotPasswordPage } from '../features/auth/forgot-password-page';
import { LoginPage } from '../features/auth/login-page';
import { ResetPasswordPage } from '../features/auth/reset-password-page';
import { EquipmentPage } from '../features/equipment/equipment-page';
import { BookPage } from '../features/booking/book-page';
import { RoomBookingPage } from '../features/booking/room-booking-page';
import { useSession } from '../features/auth/session';
import { CheckInPage } from '../features/check-in/check-in-page';
import { CodePage } from '../features/check-in/code-page';
import { AcceptPage } from '../features/invitations/accept-page';
import { InvitationsPage } from '../features/invitations/invitations-page';
import { PeopleGroups } from '../features/invitations/people-groups';
import { PrivacyPage } from '../features/auth/privacy-notice';
import { CalendarPage } from '../features/meetings/calendar-page';
import { MeetingPage } from '../features/meetings/meeting-page';
import { EditRoomPage, NewRoomPage } from '../features/rooms/room-form';
import { RoomPage } from '../features/rooms/room-page';
import { RoomsPage } from '../features/rooms/rooms-page';
import { RulesPage } from '../features/rules/rules-page';
import { TodayPage } from '../features/today/today-page';
import { UsersPage } from '../features/users/users-page';
import { useCompany } from '../shared/company';
import { Entrance } from './entrance';
import { InCompany } from './in-company';
import { ManagePage } from './manage-page';
import { Broken, NotFound } from './messages';
import { findRoom } from './places';
import { RequireRole } from './require-role';
import { SignedIn } from './signed-in';

function LegacyRooms() {
  const { user } = useSession();
  const { pathname, search } = useLocation();
  const { inCompany } = useCompany();
  return pathname === inCompany('/rooms') && user?.roles.includes('ADMIN') ? (
    <RoomsPage />
  ) : (
    <Navigate replace to={inCompany(findRoom.to) + search} />
  );
}

/** One address for a room: administrators look after it there, everyone else books it. */
function OneRoom() {
  const { user } = useSession();
  const { id = '' } = useParams();
  const { search } = useLocation();
  const { inCompany } = useCompany();
  return user?.roles.includes('ADMIN') ? (
    <RoomPage />
  ) : (
    <Navigate replace to={inCompany(`${findRoom.to}/${encodeURIComponent(id)}`) + search} />
  );
}

export const router = createBrowserRouter([
  {
    ErrorBoundary: Broken,
    children: [
      { path: '/login', Component: LoginPage },
      { path: '/forgot-password', Component: ForgotPasswordPage },
      { path: '/reset-password', Component: ResetPasswordPage },
      { path: '/invitation', Component: AcceptPage },
      { path: '/privacy', Component: PrivacyPage },
      {
        Component: SignedIn,
        children: [
          {
            path: '/c/:companyId',
            Component: InCompany,
            children: [
              { index: true, Component: TodayPage },
              { path: 'my-meetings', Component: CalendarPage },
              { path: 'meetings/:id', Component: MeetingPage },
              { path: 'account', Component: AccountPage },
              { path: 'rooms', Component: LegacyRooms },
              { path: 'rooms/find', Component: LegacyRooms },
              { path: 'book', Component: BookPage },
              { path: 'book/:id', Component: RoomBookingPage },
              { path: 'rooms/:id', Component: OneRoom },
              { path: 'rooms/:id/check-in', Component: CheckInPage },
              {
                path: 'rooms/:id/check-in-code',
                element: (
                  <RequireRole role="ADMIN">
                    <CodePage />
                  </RequireRole>
                ),
              },
              {
                path: 'rooms/new',
                element: (
                  <RequireRole role="ADMIN">
                    <NewRoomPage />
                  </RequireRole>
                ),
              },
              {
                path: 'rooms/:id/edit',
                element: (
                  <RequireRole role="ADMIN">
                    <EditRoomPage />
                  </RequireRole>
                ),
              },
              {
                path: 'equipment',
                element: (
                  <RequireRole role="ADMIN">
                    <EquipmentPage />
                  </RequireRole>
                ),
              },
              {
                path: 'rules',
                element: (
                  <RequireRole role="ADMIN">
                    <RulesPage />
                  </RequireRole>
                ),
              },
              {
                path: 'users',
                element: (
                  <RequireRole role="ADMIN">
                    <UsersPage Groups={PeopleGroups} />
                  </RequireRole>
                ),
              },
              {
                path: 'users/invitations',
                element: (
                  <RequireRole role="ADMIN">
                    <InvitationsPage />
                  </RequireRole>
                ),
              },
              {
                path: 'manage',
                element: (
                  <RequireRole role="ADMIN">
                    <ManagePage />
                  </RequireRole>
                ),
              },
              { path: '*', Component: NotFound },
            ],
          },
          { path: '*', Component: Entrance },
        ],
      },
    ],
  },
]);

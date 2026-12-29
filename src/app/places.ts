import {
  CalendarSearch,
  CircleUser,
  DoorOpen,
  Projector,
  ScrollText,
  Settings2,
  Users,
  type LucideIcon,
} from 'lucide-react';

export interface Place {
  to: string;
  label: string;
  Icon: LucideIcon;
}

export const findRoom: Place = { to: '/rooms/find', label: 'Tìm phòng', Icon: CalendarSearch };
export const rooms: Place = { to: '/rooms', label: 'Phòng', Icon: DoorOpen };
export const account: Place = { to: '/account', label: 'Tài khoản', Icon: CircleUser };

/** On a phone these share one entry, `manage`, because the bar has no room for more. */
export const managed: Place[] = [
  rooms,
  { to: '/equipment', label: 'Thiết bị', Icon: Projector },
  { to: '/rules', label: 'Nội quy', Icon: ScrollText },
  { to: '/users', label: 'Người dùng', Icon: Users },
];
export const manage: Place = { to: '/manage', label: 'Quản lý', Icon: Settings2 };

/** The place a page belongs to: the longest address it starts with. */
export const placeOf = (places: Place[], pathname: string): Place | undefined =>
  places
    .filter(({ to }) => pathname === to || pathname.startsWith(`${to}/`))
    .toSorted((a, b) => b.to.length - a.to.length)[0];

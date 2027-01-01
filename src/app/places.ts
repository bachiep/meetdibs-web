import {
  CalendarDays,
  CalendarSearch,
  CircleUser,
  DoorOpen,
  House,
  LayoutDashboard,
  Projector,
  ScrollText,
  Users,
  type LucideIcon,
} from 'lucide-react';

export interface Place {
  /** Inside a company. */
  to: string;
  label: string;
  Icon: LucideIcon;
}

export const today: Place = { to: '/', label: 'Hôm nay', Icon: House };
export const findRoom: Place = { to: '/book', label: 'Đặt phòng', Icon: CalendarSearch };
export const myMeetings: Place = {
  to: '/my-meetings',
  label: 'Lịch của tôi',
  Icon: CalendarDays,
};
export const rooms: Place = { to: '/rooms', label: 'Phòng', Icon: DoorOpen };
export const account: Place = { to: '/account', label: 'Tài khoản', Icon: CircleUser };

/** On a phone these share one entry, `manage`, because the bar has no room for more. */
export const managed: Place[] = [
  rooms,
  { to: '/equipment', label: 'Thiết bị', Icon: Projector },
  { to: '/rules', label: 'Nội quy', Icon: ScrollText },
  { to: '/users', label: 'Người dùng', Icon: Users },
];
export const manage: Place = { to: '/manage', label: 'Tổng quan', Icon: LayoutDashboard };

/** The place a page belongs to: the longest address it starts with, after `home`. */
export const placeOf = (places: Place[], home: string, pathname: string): Place | undefined =>
  places
    .filter(({ to }) =>
      // Every address starts like the first page, so only that page itself counts for it.
      to === today.to
        ? pathname === home || pathname === home + to
        : `${pathname}/`.startsWith(`${home}${to}/`),
    )
    .toSorted((a, b) => b.to.length - a.to.length)[0];

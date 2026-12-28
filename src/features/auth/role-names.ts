import type { Role } from './session';

export const roleNames: Record<Role, string> = {
  ADMIN: 'Quản trị viên',
  ORGANIZER: 'Người đặt lịch',
  PARTICIPANT: 'Người tham dự',
};

import { statusNames } from '../../shared/rooms-api';
import { deviceText, isShort, type DeviceNeed } from './devices';
import type { DayRoom, Need } from './need';

/** Why a room cannot be booked for what is needed: in words, and short enough for the button. */
export interface Problem {
  reason: string;
  button: string;
}

export const DEVICE_GONE: Problem = {
  reason: 'Có thiết bị không còn trong danh mục',
  button: 'Không đủ thiết bị',
};

export function problemOf(
  room: DayRoom,
  people: Need['people'],
  devices: DeviceNeed[],
  busy: 'no' | 'yes' | 'justNow',
): Problem | null {
  const { name, status, capacity } = room;
  if (status !== 'ACTIVE') {
    const text = statusNames[status].toLowerCase();
    return { reason: `${name} ${text}`, button: `Phòng ${text}` };
  }
  if (capacity < people) {
    return { reason: `${name} chỉ có ${capacity} chỗ`, button: `Phòng chỉ có ${capacity} chỗ` };
  }
  if (busy !== 'no') {
    const button = 'Giờ này đã có người đặt';
    return { reason: busy === 'justNow' ? `${name} vừa có người đặt` : button, button };
  }
  const short = devices.find(isShort);
  return short ? { reason: deviceText(short), button: 'Không đủ thiết bị' } : null;
}

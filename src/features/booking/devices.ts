import type { Room } from '../../shared/rooms-api';
import { inSentence } from './booking-api';
import type { Need } from './need';

export interface DeviceNeed {
  typeId: string;
  name: string;
  /** How many of these the room has of its own. */
  inRoom: number;
  /** How many have to be brought: only these are booked with the meeting. */
  extra: number;
  /** How many can be brought in this period; `undefined` until it is known. */
  free: number | undefined;
}

export function devicesFor(
  room: Pick<Room, 'equipment'>,
  needs: Need['equipment'],
  types: { id: string; name: string }[],
  available: { id: string; free: number }[],
): DeviceNeed[] {
  return needs.flatMap(({ typeId, count }) => {
    const type = types.find(({ id }) => id === typeId);
    if (!type) return [];
    const inRoom = room.equipment.find((one) => one.type === type.name)?.count ?? 0;
    const free = available.find(({ id }) => id === typeId)?.free;
    return [{ typeId, name: type.name, inRoom, extra: Math.max(0, count - inRoom), free }];
  });
}

export const isShort = ({ extra, free }: DeviceNeed) => free !== undefined && extra > free;

export function deviceText(device: DeviceNeed): string {
  const { inRoom, extra, free } = device;
  const name = inSentence(device.name);
  if (isShort(device)) return free ? `Chỉ còn ${free} ${name}` : `Không còn ${name} nào trống`;
  if (extra === 0) return `Có sẵn ${name}`;
  return `Lấy thêm ${extra} ${name}` + (inRoom > 0 ? `, phòng có sẵn ${inRoom}` : '');
}

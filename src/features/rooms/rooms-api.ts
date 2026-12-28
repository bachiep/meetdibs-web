import { z } from 'zod';
import { callApi } from '../../shared/api';
import type { paths } from '../../shared/api-types';

type ApiRoomList = paths['/api/v1/rooms']['get']['responses'][200]['content']['application/json'];

type ApiRoomInput = paths['/api/v1/rooms']['post']['requestBody']['content']['application/json'];

export const PAGE_SIZE = 20;

export const Room = z.object({
  id: z.uuid(),
  name: z.string(),
  location: z.string().nullable(),
  capacity: z.number().int(),
  description: z.string().nullable(),
  status: z.enum(['ACTIVE', 'MAINTENANCE', 'INACTIVE']),
  equipment: z.array(z.object({ type: z.string(), count: z.number().int() })),
});
const RoomList = z.object({
  items: z.array(Room),
  total: z.number().int(),
}) satisfies z.ZodType<ApiRoomList>;

export type Room = z.infer<typeof Room>;
/** Equipment has the same three. */
export type Status = Room['status'];

export const roomsKey = ['rooms'] as const;
export const roomKey = (id: string) => [...roomsKey, 'one', id] as const;

export const listRooms = (page: number) =>
  callApi(`/rooms?page=${page}&pageSize=${PAGE_SIZE}`, RoomList);

/** For choosing a room: every page, however many there are. */
export async function listAllRooms(): Promise<Room[]> {
  const rooms: Room[] = [];
  for (let page = 1; ; page++) {
    const { items, total } = await callApi(`/rooms?page=${page}&pageSize=100`, RoomList);
    rooms.push(...items);
    if (items.length === 0 || rooms.length >= total) return rooms;
  }
}

export const getRoom = (id: string) => callApi(`/rooms/${encodeURIComponent(id)}`, Room);

/** Every field an administrator can fill in; `null` means left empty. */
export type RoomInput = Required<ApiRoomInput>;

export const addRoom = (body: RoomInput) => callApi('/rooms', Room, { method: 'POST', body });

export const changeRoom = (id: string, body: Partial<RoomInput>) =>
  callApi(`/rooms/${id}`, Room, { method: 'PATCH', body });

export const setRoomStatus = (id: string, status: Status) =>
  callApi(`/rooms/${id}/status`, Room, { method: 'PUT', body: { status } });

export const statusNames: Record<Status, string> = {
  ACTIVE: 'Đang hoạt động',
  MAINTENANCE: 'Đang bảo trì',
  INACTIVE: 'Đã ngừng dùng',
};

export const equipmentText = (equipment: Room['equipment']) =>
  equipment.map(({ type, count }) => (count > 1 ? `${type} (${count})` : type)).join(', ');

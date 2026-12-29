import { z } from 'zod';
import { callApi } from '../../shared/api';
import type { paths } from '../../shared/api-types';
import type { Status } from '../rooms/rooms-api';

type Api = paths['/api/v1/equipment'];
type ApiDeviceList = Api['get']['responses'][200]['content']['application/json'];
type ApiDeviceInput = Api['post']['requestBody']['content']['application/json'];
type ApiTypeList =
  paths['/api/v1/equipment-types']['get']['responses'][200]['content']['application/json'];

export const PAGE_SIZE = 20;

const Named = z.object({ id: z.uuid(), name: z.string() });
const Device = z.object({
  id: z.uuid(),
  type: Named,
  assetCode: z.string(),
  name: z.string(),
  room: Named.nullable(),
  status: z.enum(['ACTIVE', 'MAINTENANCE', 'INACTIVE']),
});
const DeviceList = z.object({
  items: z.array(Device),
  total: z.number().int(),
  byType: z.array(z.object({ typeId: z.uuid(), count: z.number().int() })),
}) satisfies z.ZodType<ApiDeviceList>;
const TypeList = z.object({ items: z.array(Named) }) satisfies z.ZodType<ApiTypeList>;

export type Device = z.infer<typeof Device>;
export type NewDevice = Required<ApiDeviceInput>;
export type DeviceChanges = Partial<Pick<NewDevice, 'assetCode' | 'name'>>;

export const equipmentKey = ['equipment'] as const;

export interface DeviceSearch {
  /** A part of the name or the asset code. */
  q: string;
  /** Empty for every type. */
  typeId: string;
  page: number;
}

export function listDevices({ q, typeId, page }: DeviceSearch) {
  const search = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) });
  if (q) search.set('q', q);
  if (typeId) search.set('typeId', typeId);
  return callApi(`/equipment?${search}`, DeviceList);
}

export const listTypes = () => callApi('/equipment-types', TypeList);

export const addDevice = (body: NewDevice) =>
  callApi('/equipment', Device, { method: 'POST', body });

export const changeDevice = (id: string, body: DeviceChanges) =>
  callApi(`/equipment/${id}`, Device, { method: 'PATCH', body });

export const setDeviceStatus = (id: string, status: Status) =>
  callApi(`/equipment/${id}/status`, Device, { method: 'PUT', body: { status } });

/** `null` lets it move around. */
export const moveDevice = (id: string, roomId: string | null) =>
  callApi(`/equipment/${id}/room`, Device, { method: 'PUT', body: { roomId } });

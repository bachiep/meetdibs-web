import { z } from 'zod';
import { callApi } from './api';
import type { paths } from './api-types';
import type { Status } from './rooms-api';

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
  /** What the maker printed on it; `null` for anyone but administrators. */
  details: z
    .object({
      brand: z.string().nullable(),
      model: z.string().nullable(),
      serialNumber: z.string().nullable(),
    })
    .nullable(),
});
const DeviceList = z.object({
  items: z.array(Device),
  total: z.number().int(),
  byType: z.array(z.object({ typeId: z.uuid(), count: z.number().int() })),
}) satisfies z.ZodType<ApiDeviceList>;
const EquipmentType = Named.extend({
  guide: z.string().nullable(),
  nextAssetCode: z.string().nullable(),
});
const TypeList = z.object({ items: z.array(EquipmentType) }) satisfies z.ZodType<ApiTypeList>;

export type Device = z.infer<typeof Device>;
export type EquipmentType = z.infer<typeof EquipmentType>;
export type NewDevice = Required<ApiDeviceInput>;
export type DeviceChanges = Partial<Omit<NewDevice, 'typeId' | 'roomId'>>;

export const equipmentKey = ['equipment'] as const;
export const typesKey = [...equipmentKey, 'types'] as const;

export interface DeviceSearch {
  /** A part of the name, the asset code or the serial number. */
  q: string;
  /** Empty for every type. */
  typeId: string;
  status?: Status;
  page: number;
}

export function listDevices(company: string, { q, typeId, page, status }: DeviceSearch) {
  const search = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) });
  if (q) search.set('q', q);
  if (typeId) search.set('typeId', typeId);
  if (status) search.set('status', status);
  return callApi(`/equipment?${search}`, DeviceList, { company });
}

export const listTypes = (company: string) => callApi('/equipment-types', TypeList, { company });

/** `null` removes it. */
export const changeGuide = (company: string, id: string, guide: string | null) =>
  callApi(`/equipment-types/${id}`, EquipmentType, { company, method: 'PATCH', body: { guide } });

export const addDevice = (company: string, body: NewDevice) =>
  callApi('/equipment', Device, { company, method: 'POST', body });

export const changeDevice = (company: string, id: string, body: DeviceChanges) =>
  callApi(`/equipment/${id}`, Device, { company, method: 'PATCH', body });

export const setDeviceStatus = (company: string, id: string, status: Status) =>
  callApi(`/equipment/${id}/status`, Device, { company, method: 'PUT', body: { status } });

/** `null` lets it move around. */
export const moveDevice = (company: string, id: string, roomId: string | null) =>
  callApi(`/equipment/${id}/room`, Device, { company, method: 'PUT', body: { roomId } });

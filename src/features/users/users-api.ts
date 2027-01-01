import { z } from 'zod';
import { callApi } from '../../shared/api';
import type { paths } from '../../shared/api-types';
import { CurrentUser, Role } from '../auth/session';

type ApiUserList = paths['/api/v1/users']['get']['responses'][200]['content']['application/json'];
type ApiRoles =
  paths['/api/v1/users/{id}/roles']['put']['responses'][200]['content']['application/json'];
type ApiDepartments =
  paths['/api/v1/departments']['get']['responses'][200]['content']['application/json'];
type PersonChange =
  paths['/api/v1/users/{id}']['patch']['requestBody']['content']['application/json'];

export const PAGE_SIZE = 20;

export const PersonStatus = z.enum(['ACTIVE', 'PENDING', 'LOCKED', 'INACTIVE']);
export type PersonStatus = z.infer<typeof PersonStatus>;
export const personStatusNames: Record<PersonStatus, string> = {
  ACTIVE: 'Đang hoạt động',
  PENDING: 'Chưa kích hoạt',
  LOCKED: 'Bị khóa',
  INACTIVE: 'Ngừng dùng',
};

const Department = z.object({ id: z.uuid(), name: z.string() });
const User = CurrentUser.extend({
  status: PersonStatus,
  department: Department.nullable(),
  /** Cannot be locked or removed. */
  isOwner: z.boolean(),
});
export type User = z.infer<typeof User>;
const UserList = z.object({
  items: z.array(User),
  total: z.number().int(),
}) satisfies z.ZodType<ApiUserList>;
const RolesResult = z.object({ roles: z.array(Role) }) satisfies z.ZodType<ApiRoles>;
const Departments = z.object({ items: z.array(Department) }) satisfies z.ZodType<ApiDepartments>;

export const usersKey = ['users'] as const;
export const departmentsKey = ['departments'] as const;

export interface UserSearch {
  q: string;
  /** Empty for every status. */
  status: PersonStatus | '';
  page: number;
}

export function listUsers(company: string, { q, status, page }: UserSearch) {
  const query = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) });
  if (q) query.set('q', q);
  if (status) query.set('status', status);
  return callApi(`/users?${query}`, UserList, { company });
}

export const listDepartments = (company: string) =>
  callApi('/departments', Departments, { company });

export const replaceRoles = (company: string, userId: string, roles: Role[]) =>
  callApi(`/users/${userId}/roles`, RolesResult, { company, method: 'PUT', body: { roles } });

export const changePerson = (company: string, userId: string, body: PersonChange) =>
  callApi(`/users/${userId}`, User, { company, method: 'PATCH', body });

export const setPersonStatus = (
  company: string,
  userId: string,
  status: Exclude<PersonStatus, 'PENDING'>,
) => callApi(`/users/${userId}/status`, User, { company, method: 'PUT', body: { status } });

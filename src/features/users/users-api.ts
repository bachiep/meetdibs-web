import { z } from 'zod';
import { callApi } from '../../shared/api';
import type { paths } from '../../shared/api-types';
import { CurrentUser, Role } from '../auth/session';

type ApiUserList = paths['/api/v1/users']['get']['responses'][200]['content']['application/json'];
type ApiRoles =
  paths['/api/v1/users/{id}/roles']['put']['responses'][200]['content']['application/json'];

export const PAGE_SIZE = 20;

const UserList = z.object({
  items: z.array(CurrentUser),
  total: z.number().int(),
}) satisfies z.ZodType<ApiUserList>;
const RolesResult = z.object({ roles: z.array(Role) }) satisfies z.ZodType<ApiRoles>;

export type User = z.infer<typeof UserList>['items'][number];

export const usersKey = ['users'] as const;

export const listUsers = (company: string, page: number) =>
  callApi(`/users?page=${page}&pageSize=${PAGE_SIZE}`, UserList, { company });

export const replaceRoles = (company: string, userId: string, roles: Role[]) =>
  callApi(`/users/${userId}/roles`, RolesResult, { company, method: 'PUT', body: { roles } });

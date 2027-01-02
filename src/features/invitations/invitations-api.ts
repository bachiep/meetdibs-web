import { z } from 'zod';
import { callApi } from '../../shared/api';
import type { paths } from '../../shared/api-types';
import { MyCompanies, Role } from '../auth/session';

type ApiList = paths['/api/v1/invitations']['get']['responses'][200]['content']['application/json'];
type ApiResults =
  paths['/api/v1/invitations']['post']['responses'][200]['content']['application/json'];
type ApiView =
  paths['/api/v1/auth/invitation']['post']['responses'][200]['content']['application/json'];
type Invite = paths['/api/v1/invitations']['post']['requestBody']['content']['application/json'];
type NewPerson =
  paths['/api/v1/auth/accept-invitation']['post']['requestBody']['content']['application/json'];
type Member =
  paths['/api/v1/me/accept-invitation']['post']['requestBody']['content']['application/json'];

export const PAGE_SIZE = 20;
export const MOST_AT_ONCE = 50;

const Invitation = z.object({
  id: z.uuid(),
  email: z.string(),
  roles: z.array(Role),
  department: z.string().nullable(),
  invitedBy: z.string(),
  expiresAt: z.iso.datetime(),
  state: z.enum(['SENDING', 'SENT', 'FAILED', 'EXPIRED']),
});
export type Invitation = z.infer<typeof Invitation>;
const InvitationList = z.object({
  items: z.array(Invitation),
  total: z.number().int(),
  quota: z.object({ used: z.number().int(), max: z.number().int() }),
}) satisfies z.ZodType<ApiList>;

const Results = z.object({
  items: z.array(
    z.object({
      email: z.string(),
      result: z.enum([
        'INVITED',
        'INVALID_EMAIL',
        'ALREADY_MEMBER',
        'ALREADY_INVITED',
        'QUOTA_REACHED',
        'RATE_LIMITED',
      ]),
    }),
  ),
}) satisfies z.ZodType<ApiResults>;
export type InviteResult = z.infer<typeof Results>['items'][number];

export const invitationsKey = ['invitations'] as const;

export const listInvitations = (company: string, page: number) =>
  callApi(`/invitations?page=${page}&pageSize=${PAGE_SIZE}`, InvitationList, { company });

export const invite = (company: string, body: Invite) =>
  callApi('/invitations', Results, { company, method: 'POST', body });

export const resend = (company: string, id: string) =>
  callApi(`/invitations/${id}/resend`, z.void(), { company, method: 'POST' });

export const withdraw = (company: string, id: string) =>
  callApi(`/invitations/${id}`, z.void(), { company, method: 'DELETE' });

const InvitationView = z.object({
  company: z.string(),
  /** Only while nobody has an account with it. */
  email: z.string().nullable(),
  hasAccount: z.boolean(),
  mustConsent: z.boolean(),
}) satisfies z.ZodType<ApiView>;
export type InvitationView = z.infer<typeof InvitationView>;

/** Only looks: the invitation stays good until somebody accepts it. */
export const viewInvitation = (token: string) =>
  callApi('/auth/invitation', InvitationView, { method: 'POST', body: { token } });

export const acceptAsNew = (body: NewPerson) =>
  callApi('/auth/accept-invitation', MyCompanies, { method: 'POST', body });

export const acceptSignedIn = (body: Member) =>
  callApi('/me/accept-invitation', MyCompanies, { method: 'POST', body });

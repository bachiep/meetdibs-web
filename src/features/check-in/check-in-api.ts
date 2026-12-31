import { z } from 'zod';
import { ApiFailure, callApi } from '../../shared/api';
import type { paths } from '../../shared/api-types';
import { companyPath } from '../../shared/company';
import { Meeting } from '../booking/booking-api';

type ApiAnswer =
  paths['/api/v1/rooms/{id}/check-in']['post']['responses'][200]['content']['application/json'];

const Answer = z.object({
  meeting: Meeting,
  /** Somebody had already done it. */
  already: z.boolean(),
}) satisfies z.ZodType<ApiAnswer>;

export const checkIn = (
  company: string,
  roomId: string,
  body: { code: string; meetingId?: string },
) =>
  callApi(`/rooms/${encodeURIComponent(roomId)}/check-in`, Answer, {
    company,
    method: 'POST',
    body,
  });

const Time = z.iso.datetime();
const About = z.object({ meetingId: z.uuid() });
const Refusal = z.discriminatedUnion('reason', [
  z.object({ reason: z.literal('WRONG_CODE') }),
  z.object({ reason: z.literal('NOT_IN_MEETING') }),
  About.extend({ reason: z.literal('TOO_EARLY'), opensAt: Time }),
  About.extend({ reason: z.literal('TOO_LATE'), deadline: Time }),
  About.extend({ reason: z.literal('WRONG_ROOM'), room: z.string(), startAt: Time }),
  About.extend({ reason: z.literal('RELEASED'), releasedAt: Time, isFree: z.boolean() }),
  z.object({
    reason: z.literal('CHOOSE_MEETING'),
    meetings: z.array(z.object({ id: z.uuid(), title: z.string(), startAt: Time, endAt: Time })),
  }),
]);
export type Refusal = z.infer<typeof Refusal>;

/** Why the room was not given, or `undefined` for any other failure. */
export const refusalOf = (error: Error): Refusal | undefined =>
  error instanceof ApiFailure && error.code === 'INVALID_STATE'
    ? Refusal.safeParse(error.details).data
    : undefined;

const Code = z.object({ code: z.string() });
export const codeKey = (roomId: string) => ['check-in-code', roomId];
export const roomCode = (company: string, roomId: string) =>
  callApi(`/rooms/${roomId}/check-in-code`, Code, { company });
/** From then on the printed one no longer works. */
export const changeRoomCode = (company: string, roomId: string) =>
  callApi(`/rooms/${roomId}/check-in-code`, Code, { company, method: 'POST' });

/** What the QR code says. After `#`, the code never reaches a server log. */
export const checkInAddress = (company: string, roomId: string, code: string) =>
  `${window.location.origin}${companyPath(company, `/rooms/${roomId}/check-in`)}#${code}`;

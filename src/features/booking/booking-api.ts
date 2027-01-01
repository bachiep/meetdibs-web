import { z } from 'zod';
import { ApiFailure, callApi } from '../../shared/api';
import type { paths } from '../../shared/api-types';
import { fromVietnam } from '../../shared/time';
import { Room } from '../../shared/rooms-api';

type ApiMeeting =
  paths['/api/v1/meetings']['post']['responses'][201]['content']['application/json'];
type ApiMeetings =
  paths['/api/v1/meetings']['get']['responses'][200]['content']['application/json'];
type ApiPeople =
  paths['/api/v1/users/search']['get']['responses'][200]['content']['application/json'];
type ApiFreeDevices =
  paths['/api/v1/equipment/availability']['get']['responses'][200]['content']['application/json'];
type ApiAvailability =
  paths['/api/v1/rooms/availability']['get']['responses'][200]['content']['application/json'];

const Devices = z.array(z.object({ type: z.string(), count: z.number().int() }));
const Suggestion = Room.extend({ builtIn: Devices, toBring: Devices });
type Suggestion = z.infer<typeof Suggestion>;

const Availability = z.object({
  rooms: z.array(Suggestion),
  noneBecause: z.enum(['TOO_SMALL', 'BUSY', 'NO_EQUIPMENT']).nullable(),
}) satisfies z.ZodType<ApiAvailability>;
export type Availability = z.infer<typeof Availability>;

/** What is being looked for. Kept in the address, so going back or sharing it finds the same. */
export const Search = z.object({
  date: z.iso.date(),
  time: z.string().regex(/^([01]\d|2[0-3]):(00|15|30|45)$/),
  minutes: z.coerce.number().multipleOf(15).min(15).max(480),
  people: z.coerce.number().int().min(1).max(1000),
  /** Written the way the API takes it: `<type id>:<count>`, once for each type. */
  equipment: z.array(z.string().regex(/^[0-9a-f-]{36}:([1-9][0-9]?|100)$/)),
  /** The meeting this is for, when it moves: what it holds now counts as free. */
  meeting: z.uuid().optional(),
});
export type Search = z.infer<typeof Search>;

/** Given as a length and not an end, a meeting may go past midnight but never end too early. */
export function periodOf({ date, time, minutes }: Pick<Search, 'date' | 'time' | 'minutes'>) {
  const start = fromVietnam(date, time);
  const end = new Date(start.getTime() + minutes * 60_000);
  return { startAt: start.toISOString(), endAt: end.toISOString() };
}

export const availabilityKey = ['availability'] as const;
export function findRooms(company: string, search: Search): Promise<Availability> {
  const query = new URLSearchParams({ ...periodOf(search), attendees: String(search.people) });
  for (const need of search.equipment) query.append('equipment', need);
  if (search.meeting) query.set('excludeMeetingId', search.meeting);
  return callApi(`/rooms/availability?${query.toString()}`, Availability, { company });
}

const listed = new Intl.ListFormat('vi', { type: 'conjunction' });
/** A kind of device in the middle of a sentence. */
export const inSentence = (type: string) => type.charAt(0).toLowerCase() + type.slice(1);
/** For example "máy chiếu và 2 webcam". */
export const listDevices = (devices: Suggestion['builtIn'], write: (count: number) => string) =>
  listed.format(devices.map(({ type, count }) => write(count) + inSentence(type)));

export const countOver1 = (count: number) => (count > 1 ? `${count} ` : '');

/** For example "10 chỗ, có sẵn máy chiếu". */
export function reasonText({
  capacity,
  builtIn,
  toBring,
}: Pick<Suggestion, 'capacity' | 'builtIn' | 'toBring'>): string {
  return [
    `${capacity} chỗ`,
    builtIn.length > 0 && `có sẵn ${listDevices(builtIn, countOver1)}`,
    toBring.length > 0 && `mang tới ${listDevices(toBring, (count) => `${count} `)}`,
  ]
    .filter(Boolean)
    .join(', ');
}

const Schedule = z.object({
  rooms: z.array(
    Room.extend({
      busy: z.array(
        z.object({
          startAt: z.iso.datetime(),
          endAt: z.iso.datetime(),
          /** `null` for a meeting of others. */
          meeting: z.object({ id: z.uuid() }).nullable(),
        }),
      ),
    }),
  ),
});
export const scheduleOn = (company: string, date: string) =>
  callApi('/rooms/schedule?date=' + date, Schedule, { company });
export type ScheduleRoom = z.infer<typeof Schedule>['rooms'][number];

const FreeDevices = z.object({
  types: z.array(z.object({ id: z.uuid(), name: z.string(), free: z.number().int() })),
}) satisfies z.ZodType<Pick<ApiFreeDevices, 'types'>>;
type Period = ReturnType<typeof periodOf>;

/** How many devices that can be carried to a room nobody has booked in this period. */
export function freeDevices(company: string, period: Period, meeting?: string) {
  const query = new URLSearchParams(period);
  if (meeting) query.set('excludeMeetingId', meeting);
  return callApi(`/equipment/availability?${query}`, FreeDevices, { company });
}

const MeetingState = z.enum([
  'CANCELLED',
  'NO_SHOW',
  'ENDED',
  'IN_PROGRESS',
  'CHECKED_IN',
  'AWAITING_CHECK_IN',
  'UPCOMING',
]);
const Place = z.object({ id: z.uuid(), name: z.string(), location: z.string().nullable() });
const Response = z.enum(['PENDING', 'ACCEPTED', 'DECLINED']);
const MyMeeting = z.object({
  id: z.uuid(),
  title: z.string(),
  startAt: z.iso.datetime(),
  endAt: z.iso.datetime(),
  state: MeetingState,
  room: Place,
  organizer: z.object({ id: z.uuid(), fullName: z.string() }),
  /** `null` for somebody who was not invited, such as the organizer. */
  myResponse: Response.nullable(),
  /** When the room can be claimed, and what became of that. */
  checkIn: z.object({
    opensAt: z.iso.datetime(),
    deadline: z.iso.datetime(),
    checkedInAt: z.iso.datetime().nullable(),
    checkedOutAt: z.iso.datetime().nullable(),
    releasedAt: z.iso.datetime().nullable(),
  }),
});
export type MyMeeting = z.infer<typeof MyMeeting>;
const MyMeetings = z.object({ items: z.array(MyMeeting) }) satisfies z.ZodType<ApiMeetings>;

export const meetingsKey = ['meetings'] as const;
/** Meetings of whoever is signed in, from one day in Vietnam to another, both included. */
export const myMeetings = (company: string, from: string, to: string) =>
  callApi(`/meetings?from=${from}&to=${to}`, MyMeetings, { company });

export const Meeting = MyMeeting.extend({
  description: z.string().nullable(),
  expectedAttendees: z.number().int(),
  equipment: z.array(
    z.object({ typeId: z.uuid(), type: z.string(), assetCode: z.string(), name: z.string() }),
  ),
  /** Everyone invited, by name. */
  participants: z.array(
    z.object({
      id: z.uuid(),
      fullName: z.string(),
      response: Response,
      /** Has another meeting at that time. `null` for who does not plan this one. */
      isBusy: z.boolean().nullable(),
    }),
  ),
  meetingUrl: z.string().nullable(),
  /** Goes up with each change, so that nobody overwrites what they have not seen. */
  version: z.number().int(),
}) satisfies z.ZodType<ApiMeeting>;
export type Meeting = z.infer<typeof Meeting>;

export const getMeeting = (company: string, id: string) =>
  callApi(`/meetings/${encodeURIComponent(id)}`, Meeting, { company });

const People = z.object({
  items: z.array(
    z.object({
      id: z.uuid(),
      fullName: z.string(),
      email: z.string(),
      department: z.string().nullable(),
    }),
  ),
}) satisfies z.ZodType<ApiPeople>;
export type Person = z.infer<typeof People>['items'][number];

/** Who can be invited; at most ten. */
export const findPeople = (company: string, q: string) =>
  callApi(`/users/search?${new URLSearchParams({ q })}`, People, { company });

/** Meetings to come that still wait for an answer of whoever is signed in. */
export const unansweredMeetings = (company: string) =>
  callApi('/meetings/unanswered', MyMeetings, { company });

export const inviteToMeeting = (company: string, id: string, inviteeIds: string[]) =>
  callApi(`/meetings/${id}/participants`, Meeting, {
    company,
    method: 'POST',
    body: { inviteeIds },
  });

export const uninvite = (company: string, id: string, userId: string) =>
  callApi(`/meetings/${id}/participants/${userId}`, Meeting, { company, method: 'DELETE' });

export const respond = (company: string, id: string, response: 'ACCEPTED' | 'DECLINED') =>
  callApi(`/meetings/${id}/response`, Meeting, { company, method: 'PUT', body: { response } });

export type MeetingChanges =
  paths['/api/v1/meetings/{id}']['patch']['requestBody']['content']['application/json'];

/**
 * Safe to send again: when it was saved before and only the answer got lost, the meeting comes
 * back as it is now.
 */
export async function changeMeeting(
  company: string,
  id: string,
  body: MeetingChanges,
): Promise<Meeting> {
  try {
    return await callApi(`/meetings/${id}`, Meeting, { company, method: 'PATCH', body });
  } catch (error) {
    if (!(error instanceof ApiFailure) || error.code !== 'MEETING_CHANGED') throw error;
    const latest = await getMeeting(company, id);
    if (isAsAsked(latest, body)) return latest;
    throw error;
  }
}

function isAsAsked(meeting: Meeting, { roomId, equipment, ...changes }: MeetingChanges) {
  const texts = { ...changes, version: undefined };
  const held = (typeId: string) => meeting.equipment.filter((one) => one.typeId === typeId).length;
  const count = equipment?.reduce((sum, need) => sum + need.count, 0);
  return (
    (roomId === undefined || roomId === meeting.room.id) &&
    (count === undefined || count === meeting.equipment.length) &&
    (equipment ?? []).every((need) => need.count === held(need.typeId)) &&
    (Object.keys(texts) as (keyof typeof texts)[]).every(
      (key) => texts[key] === undefined || texts[key] === meeting[key],
    )
  );
}

type ApiReasons =
  paths['/api/v1/cancel-reasons']['get']['responses'][200]['content']['application/json'];
const CancelReasons = z.object({
  items: z.array(z.object({ id: z.uuid(), name: z.string() })),
}) satisfies z.ZodType<ApiReasons>;
export const cancelReasons = (company: string) =>
  callApi('/cancel-reasons', CancelReasons, { company });

/** Safe to send again: a cancelled meeting stays as it is. */
export const cancelMeeting = (
  company: string,
  id: string,
  body: { reasonId: string; note: string | null },
) => callApi(`/meetings/${id}/cancel`, Meeting, { company, method: 'POST', body });

/** Gives the room back before the end. Safe to send again. */
export const checkOut = (company: string, id: string) =>
  callApi(`/meetings/${id}/check-out`, Meeting, { company, method: 'POST' });

export type Booking = Required<
  Omit<
    paths['/api/v1/meetings']['post']['requestBody']['content']['application/json'],
    'description'
  >
>;

/**
 * Safe to send again with the same `requestKey`: the API makes one meeting for it. When something
 * was changed in between, that first meeting comes back with `isEarlier`.
 */
export async function bookRoom(
  company: string,
  body: Booking,
): Promise<{ meeting: Meeting; isEarlier: boolean }> {
  try {
    const meeting = await callApi('/meetings', Meeting, { company, method: 'POST', body });
    return { meeting, isEarlier: false };
  } catch (error) {
    if (!(error instanceof ApiFailure) || error.code !== 'IDEMPOTENCY_CONFLICT') throw error;
    const id = z.uuid().parse(error.details.meetingId);
    return { meeting: await getMeeting(company, id), isEarlier: true };
  }
}

export const WRONG_LINK = 'Link phải bắt đầu bằng https://, không có khoảng trắng.';
/** The same rule as the API: https, and nothing that hides the real host behind a user name. */
export function isMeetingUrl(text: string): boolean {
  if (!/^https:\/\/[^\p{C}\p{Z}]+$/u.test(text) || !URL.canParse(text)) return false;
  const { username, password } = new URL(text);
  return !username && !password;
}

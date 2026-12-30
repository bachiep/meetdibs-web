import { z } from 'zod';
import { ApiFailure, callApi } from '../../shared/api';
import type { paths } from '../../shared/api-types';
import { fromVietnam } from '../../shared/time';
import { Room } from '../../shared/rooms-api';

type ApiMeeting =
  paths['/api/v1/meetings']['post']['responses'][201]['content']['application/json'];
type ApiMeetings =
  paths['/api/v1/meetings']['get']['responses'][200]['content']['application/json'];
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
  return callApi(`/rooms/availability?${query.toString()}`, Availability, { company });
}

const listed = new Intl.ListFormat('vi', { type: 'conjunction' });
/** A kind of device in the middle of a sentence. */
export const inSentence = (type: string) => type.charAt(0).toLowerCase() + type.slice(1);
const names = (devices: Suggestion['builtIn'], write: (count: number) => string) =>
  listed.format(devices.map(({ type, count }) => write(count) + inSentence(type)));

/** For example "10 chỗ, có sẵn máy chiếu". */
export function reasonText({
  capacity,
  builtIn,
  toBring,
}: Pick<Suggestion, 'capacity' | 'builtIn' | 'toBring'>): string {
  return [
    `${capacity} chỗ`,
    builtIn.length > 0 && `có sẵn ${names(builtIn, (count) => (count > 1 ? `${count} ` : ''))}`,
    toBring.length > 0 && `mang tới ${names(toBring, (count) => `${count} `)}`,
  ]
    .filter(Boolean)
    .join(', ');
}

const Schedule = z.object({
  rooms: z.array(
    Room.extend({
      busy: z.array(z.object({ startAt: z.iso.datetime(), endAt: z.iso.datetime() })),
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
export const freeDevices = (company: string, period: Period) =>
  callApi(`/equipment/availability?${new URLSearchParams(period)}`, FreeDevices, { company });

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
const MyMeeting = z.object({
  id: z.uuid(),
  title: z.string(),
  startAt: z.iso.datetime(),
  endAt: z.iso.datetime(),
  state: MeetingState,
  room: Place,
  organizer: z.object({ id: z.uuid(), fullName: z.string() }),
  /** `null` for somebody who was not invited, such as the organizer. */
  myResponse: z.enum(['PENDING', 'ACCEPTED', 'DECLINED']).nullable(),
});
export type MyMeeting = z.infer<typeof MyMeeting>;
const MyMeetings = z.object({ items: z.array(MyMeeting) }) satisfies z.ZodType<ApiMeetings>;

export const meetingsKey = ['meetings'] as const;
/** Meetings of whoever is signed in, from one day in Vietnam to another, both included. */
export const myMeetings = (company: string, from: string, to: string) =>
  callApi(`/meetings?from=${from}&to=${to}`, MyMeetings, { company });

const Meeting = MyMeeting.extend({
  description: z.string().nullable(),
  expectedAttendees: z.number().int(),
  equipment: z.array(z.object({ type: z.string(), assetCode: z.string(), name: z.string() })),
  meetingUrl: z.string().nullable(),
}) satisfies z.ZodType<Omit<ApiMeeting, 'version'>>;
export type Meeting = z.infer<typeof Meeting>;

export const getMeeting = (company: string, id: string) =>
  callApi(`/meetings/${encodeURIComponent(id)}`, Meeting, { company });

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

const OPENS_BEFORE = 10;
const CLOSES_AFTER = 15;

/** BR-03 and BR-21: when the room can be checked in to, for a meeting booked at this moment. */
export function checkInWindow(
  { startAt, endAt }: Pick<Meeting, 'startAt' | 'endAt'>,
  bookedAt: Date,
): { from: Date; to: Date } {
  const start = Date.parse(startAt);
  const closes = Math.max(start, bookedAt.getTime()) + CLOSES_AFTER * 60_000;
  return {
    from: new Date(start - OPENS_BEFORE * 60_000),
    to: new Date(Math.min(closes, Date.parse(endAt))),
  };
}

/** The same rule as the API: https, and nothing that hides the real host behind a user name. */
export function isMeetingUrl(text: string): boolean {
  if (!/^https:\/\/[^\p{C}\p{Z}]+$/u.test(text) || !URL.canParse(text)) return false;
  const { username, password } = new URL(text);
  return !username && !password;
}

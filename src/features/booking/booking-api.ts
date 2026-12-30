import { z } from 'zod';
import { callApi } from '../../shared/api';
import type { paths } from '../../shared/api-types';
import { fromVietnam } from '../../shared/time';
import { Room } from '../../shared/rooms-api';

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

export function findRooms(company: string, search: Search): Promise<Availability> {
  const query = new URLSearchParams({ ...periodOf(search), attendees: String(search.people) });
  for (const need of search.equipment) query.append('equipment', need);
  return callApi(`/rooms/availability?${query.toString()}`, Availability, { company });
}

const listed = new Intl.ListFormat('vi', { type: 'conjunction' });
const names = (devices: Suggestion['builtIn'], write: (count: number) => string) =>
  listed.format(
    devices.map(({ type, count }) => write(count) + type.charAt(0).toLowerCase() + type.slice(1)),
  );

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

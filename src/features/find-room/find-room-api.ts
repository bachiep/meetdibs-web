import { z } from 'zod';
import { callApi } from '../../shared/api';
import type { paths } from '../../shared/api-types';
import { fromVietnam } from '../../shared/time';
import { Room } from '../rooms/rooms-api';

type ApiAvailability =
  paths['/api/v1/rooms/availability']['get']['responses'][200]['content']['application/json'];

const Availability = z.object({
  rooms: z.array(Room),
  noneBecause: z.enum(['TOO_SMALL', 'BUSY']).nullable(),
}) satisfies z.ZodType<ApiAvailability>;
export type Availability = z.infer<typeof Availability>;

/** What is being looked for. Kept in the address, so going back or sharing it finds the same. */
export const Search = z.object({
  date: z.iso.date(),
  time: z.string().regex(/^([01]\d|2[0-3]):(00|15|30|45)$/),
  minutes: z.coerce.number().multipleOf(15).min(15).max(480),
  people: z.coerce.number().int().min(1).max(1000),
});
export type Search = z.infer<typeof Search>;

/** Given as a length and not an end, a meeting may go past midnight but never end too early. */
export function periodOf({ date, time, minutes }: Omit<Search, 'people'>) {
  const start = fromVietnam(date, time);
  const end = new Date(start.getTime() + minutes * 60_000);
  return { startAt: start.toISOString(), endAt: end.toISOString() };
}

export function findRooms(search: Search): Promise<Availability> {
  const query = new URLSearchParams({ ...periodOf(search), attendees: String(search.people) });
  return callApi(`/rooms/availability?${query.toString()}`, Availability);
}

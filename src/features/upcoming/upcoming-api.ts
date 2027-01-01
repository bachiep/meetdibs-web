import { z } from 'zod';
import { callApi } from '../../shared/api';
import type { paths } from '../../shared/api-types';

type ApiUpcoming =
  paths['/api/v1/rooms/{id}/upcoming-bookings']['get']['responses'][200]['content']['application/json'];

const Upcoming = z.object({
  total: z.number().int(),
  items: z.array(
    z.object({
      meetingId: z.uuid(),
      title: z.string(),
      organizerName: z.string(),
      roomName: z.string(),
      startAt: z.iso.datetime(),
      endAt: z.iso.datetime(),
      attendees: z.number().int(),
    }),
  ),
}) satisfies z.ZodType<ApiUpcoming>;
export type Upcoming = z.infer<typeof Upcoming>;

/** Meetings that have not ended yet in a room, that rely on a device, or that somebody organizes. */
export const listUpcoming = (company: string, kind: 'rooms' | 'equipment' | 'users', id: string) =>
  callApi(`/${kind}/${id}/upcoming-bookings`, Upcoming, { company });

/** Meetings in a room with more people than `capacity`. */
export const listTooLarge = (company: string, roomId: string, capacity: number) =>
  callApi(`/rooms/${roomId}/upcoming-bookings?overCapacity=${capacity}`, Upcoming, { company });

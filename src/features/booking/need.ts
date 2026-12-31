import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { fromVietnam, toVietnam } from '../../shared/time';
import { statusNames, type Room } from '../../shared/rooms-api';
import { Search, type Meeting, type ScheduleRoom } from './booking-api';

export type Need = Omit<Search, 'equipment'> & { equipment: { typeId: string; count: number }[] };
export const asSearch = (need: Need): Search => ({
  ...need,
  equipment: need.equipment.map((e) => e.typeId + ':' + e.count),
});
/** The same need in an address, to keep it from page to page. */
export function asQuery(need: Need): URLSearchParams {
  const { date, time, minutes, people, equipment, meeting } = asSearch(need);
  const query = new URLSearchParams({
    date,
    time,
    minutes: String(minutes),
    people: String(people),
  });
  for (const item of equipment) query.append('equipment', item);
  if (meeting) query.set('meeting', meeting);
  return query;
}
/** What a meeting has now, as the start for moving it. */
export function needOf(meeting: Meeting, room: Pick<Room, 'equipment'> | undefined): Need {
  const counts = new Map<string, number>();
  for (const { typeId, type } of meeting.equipment) {
    const inRoom = room?.equipment.find((one) => one.type === type)?.count ?? 0;
    counts.set(typeId, (counts.get(typeId) ?? inRoom) + 1);
  }
  return {
    ...toVietnam(new Date(meeting.startAt)),
    minutes: (Date.parse(meeting.endAt) - Date.parse(meeting.startAt)) / 60_000,
    people: meeting.expectedAttendees,
    equipment: Array.from(counts, ([typeId, count]) => ({ typeId, count })),
    meeting: meeting.id,
  };
}
export const dayAfter = (date: string, n = 1) =>
  new Date(Date.parse(date) + n * 86400000).toISOString().slice(0, 10);
export const minute = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
export const clock = (m: number) =>
  String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
/** For example "23:00 – 00:30 hôm sau". */
export function hoursOf({ time, minutes }: Pick<Need, 'time' | 'minutes'>): string {
  const end = minute(time) + minutes;
  return time + ' – ' + clock(end) + (end >= 1440 ? ' hôm sau' : '');
}
export function nowAtQuarter() {
  const ms = Date.now();
  return {
    today: toVietnam(new Date(ms)),
    next: toVietnam(new Date(Math.ceil(ms / 900000) * 900000)),
  };
}
/** From the quarter of an hour that is running, for using a room at once. */
export function rightNow(now: Date, minutes: number, people: number): Need {
  const { date, time } = toVietnam(now);
  return { date, time: clock(Math.floor(minute(time) / 15) * 15), minutes, people, equipment: [] };
}
function initial(params: URLSearchParams, { today, next }: ReturnType<typeof nowAtQuarter>): Need {
  const get = (field: keyof Search) => Search.shape[field].safeParse(params.get(field)).data;
  const date = Search.shape.date.safeParse(params.get('date')).data;
  const valid = date && date >= today.date && date <= dayAfter(today.date, 90);
  const time = Search.shape.time.safeParse(params.get('time')).data;
  const items = new Map<string, number>();
  for (const raw of params.getAll('equipment')) {
    if (
      Search.shape.equipment.element.safeParse(raw).success &&
      /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}:/.test(raw)
    )
      items.set(raw.slice(0, 36), Number(raw.slice(37)));
  }
  return {
    date: valid ? date : next.date,
    time: time ?? next.time,
    minutes: Number(get('minutes') ?? 60),
    people: Number(get('people') ?? 2),
    equipment: Array.from(items, ([typeId, count]) => ({ typeId, count })),
    meeting: Search.shape.meeting.safeParse(params.get('meeting') ?? undefined).data,
  };
}
/** Lives with the loaded data of a company, so another company or person never gets it. */
const keptKey = ['need'] as const;

/** What was looked for last, for coming back through the menu. A time that is over is left out. */
function kept(client: QueryClient, { today }: ReturnType<typeof nowAtQuarter>): URLSearchParams {
  const params = new URLSearchParams(client.getQueryData<string>(keptKey));
  const start = `${params.get('date')} ${params.get('time')}`;
  if (start < `${today.date} ${today.time}`) {
    params.delete('date');
    params.delete('time');
  }
  return params;
}
export const forgetNeed = (client: QueryClient) => client.removeQueries({ queryKey: keptKey });

export function useNeed() {
  const [params, setParams] = useSearchParams();
  const [now] = useState(nowAtQuarter);
  const client = useQueryClient();
  const need = initial(params.size > 0 ? params : kept(client, now), now);
  const asked = params.toString();
  const isMove = need.meeting !== undefined;
  useEffect(() => {
    if (!asked || isMove) return;
    client.setQueryDefaults(keptKey, { gcTime: Infinity });
    client.setQueryData(keptKey, asked);
  }, [client, asked, isMove]);
  function change(patch: Partial<Need>) {
    setParams(asQuery({ ...need, ...patch }), {
      replace: true,
      preventScrollReset: true,
      flushSync: true,
    });
  }
  return [need, change] as const;
}
export type DayRoom = Omit<ScheduleRoom, 'busy'> & { busy: { start: number; end: number }[] };
/** When the rooms are taken on a day. The meeting that is being moved does not count. */
export function onDay(
  date: string,
  rooms: ScheduleRoom[],
  tomorrow: ScheduleRoom[],
  moving?: string,
): DayRoom[] {
  const zero = fromVietnam(date, '00:00').getTime();
  const offset = (s: string) => (Date.parse(s) - zero) / 60000;
  const later = new Map(tomorrow.map((r) => [r.id, r.busy]));
  return rooms.map((r) => ({
    ...r,
    busy: [...r.busy, ...(later.get(r.id) ?? []).filter((b) => offset(b.startAt) >= 1440)]
      .filter(({ meeting }) => meeting === null || meeting.id !== moving)
      .map((b) => ({ start: offset(b.startAt), end: offset(b.endAt) })),
  }));
}
export const taken = (r: DayRoom, start: number, length: number) =>
  r.busy.find((b) => b.start < start + length && b.end > start);
/** Whether a room can be used for as long as `need` says, and until when that stays so. */
export function roomNow(
  room: DayRoom,
  need: Pick<Need, 'time' | 'minutes'>,
): { isFree: boolean; text: string } {
  if (room.status !== 'ACTIVE') return { isFree: false, text: statusNames[room.status] };
  const start = minute(need.time);
  const busy = taken(room, start, need.minutes);
  if (busy) {
    const text = busy.start <= start ? `Bận tới ${clock(busy.end)}` : null;
    return { isFree: false, text: text ?? `Có người đặt ${clock(busy.start)}` };
  }
  const next = room.busy.find((one) => one.start >= start + need.minutes && one.start < 1440);
  return { isFree: true, text: next ? `Trống tới ${clock(next.start)}` : 'Trống tới hết ngày' };
}
export function freeRooms(rooms: DayRoom[], need: Need) {
  const start = minute(need.time);
  return rooms.filter(
    (r) => r.status === 'ACTIVE' && r.capacity >= need.people && !taken(r, start, need.minutes),
  );
}
export function nextFree(rooms: DayRoom[], need: Need) {
  for (let start = minute(need.time) + 15; start < 1440; start += 15) {
    const time = clock(start);
    const room = freeRooms(rooms, { ...need, time })[0];
    if (room) return { time, room };
  }
  return null;
}

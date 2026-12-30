import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { fromVietnam, toVietnam } from '../../shared/time';
import { Search, type ScheduleRoom } from './booking-api';

export type Need = Omit<Search, 'equipment'> & { equipment: { typeId: string; count: number }[] };
export const asSearch = (need: Need): Search => ({
  ...need,
  equipment: need.equipment.map((e) => e.typeId + ':' + e.count),
});
/** The same need in an address, to keep it from page to page. */
export function asQuery(need: Need): URLSearchParams {
  const { date, time, minutes, people, equipment } = asSearch(need);
  const query = new URLSearchParams({
    date,
    time,
    minutes: String(minutes),
    people: String(people),
  });
  for (const item of equipment) query.append('equipment', item);
  return query;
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
  };
}
export function useNeed() {
  const [params, setParams] = useSearchParams();
  const [now] = useState(nowAtQuarter);
  const need = initial(params, now);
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
export function onDay(date: string, rooms: ScheduleRoom[], tomorrow: ScheduleRoom[]): DayRoom[] {
  const zero = fromVietnam(date, '00:00').getTime();
  const offset = (s: string) => (Date.parse(s) - zero) / 60000;
  const later = new Map(tomorrow.map((r) => [r.id, r.busy]));
  return rooms.map((r) => ({
    ...r,
    busy: [...r.busy, ...(later.get(r.id) ?? []).filter((b) => offset(b.startAt) >= 1440)].map(
      (b) => ({ start: offset(b.startAt), end: offset(b.endAt) }),
    ),
  }));
}
export const taken = (r: DayRoom, start: number, length: number) =>
  r.busy.find((b) => b.start < start + length && b.end > start);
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

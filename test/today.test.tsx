import { expect, test } from 'vitest';
import type { MyMeeting } from '../src/features/booking/booking-api';
import { weekOf, piecesOn } from '../src/features/meetings/week';
import { dayWindow, gapsOf, greeting, minutesPerDay } from '../src/features/today/day';
import { groupByPlace } from '../src/shared/places-of-rooms';
import { fromVietnam } from '../src/shared/time';

const DAY = '2026-12-29';
const NEXT_DAY = '2026-12-30';
const meeting = (from: string, to: string, more: Partial<MyMeeting> = {}) => {
  const moment = (text: string) => {
    const [date, time] = text.includes(' ') ? text.split(' ') : [DAY, text];
    return fromVietnam(date!, time!).toISOString();
  };
  return {
    id: from + to,
    state: 'UPCOMING',
    myResponse: null,
    startAt: moment(from),
    endAt: moment(to),
    ...more,
  } as MyMeeting;
};
const h = (hours: number, minutes = 0) => hours * 60 + minutes;

test('TC-3-89 the gaps to book in are what is left of today', () => {
  const pieces = piecesOn(DAY, [
    meeting('11:00', '12:00'),
    meeting('11:30', '12:30'),
    meeting('12:45', '13:00'),
    meeting('23:00', `${NEXT_DAY} 01:00`),
  ]);
  expect(gapsOf(pieces, h(10, 7), dayWindow(pieces))).toEqual([
    { from: h(10, 15), to: h(11) },
    { from: h(13), to: h(23) },
  ]);
});

test('TC-3-89 a meeting that is off leaves its time free', () => {
  const pieces = piecesOn(DAY, [
    meeting('11:00', '12:00', { state: 'CANCELLED' }),
    meeting('14:00', '15:00', { myResponse: 'DECLINED' }),
  ]);
  expect(gapsOf(pieces, h(8), dayWindow(pieces))).toEqual([{ from: h(8), to: h(19) }]);
  expect(gapsOf([], h(18, 40), [h(7), h(19)])).toEqual([]);
});

test('TC-3-99 the ruler holds every meeting of the day', () => {
  const windowOf = (...meetings: MyMeeting[]) => dayWindow(piecesOn(DAY, meetings));
  expect(windowOf(meeting('09:00', '10:00'), meeting('23:00', `${NEXT_DAY} 01:00`))).toEqual([
    h(7),
    h(24),
  ]);
  expect(windowOf(meeting('05:30', '06:30'))).toEqual([h(5), h(19)]);
  expect(windowOf()).toEqual([h(7), h(19)]);
});

test('TC-3-91 the hours of a week, without what does not take place', () => {
  const days = weekOf('2026-12-28', [
    meeting('2026-12-28 09:00', '2026-12-28 10:00'),
    meeting('2026-12-28 11:00', '2026-12-28 12:00', { state: 'CANCELLED' }),
    meeting('2026-12-28 13:00', '2026-12-28 14:00', { myResponse: 'DECLINED' }),
    meeting('2026-12-28 15:00', '2026-12-28 15:30'),
    meeting('23:00', `${NEXT_DAY} 01:00`),
  ]);
  expect(days.map(({ pieces }) => minutesPerDay(pieces))).toEqual([90, 60, 60, 0, 0, 0, 0]);
});

test.each([
  ['10:59', 'sáng'],
  ['11:00', 'trưa'],
  ['12:59', 'trưa'],
  ['13:00', 'chiều'],
  ['17:59', 'chiều'],
  ['18:00', 'tối'],
])('TC-3-84 at %s it says good %s', (time, part) => {
  expect(greeting(time)).toBe(`Chào buổi ${part}`);
});

test('TC-2-130 rooms are grouped by the place that was typed', () => {
  const rooms = ['Tầng 10', 'tầng 2', ' Tầng  2 ', null, 'Tầng 3'].map((location, i) => ({
    name: `P${i}`,
    location,
  }));
  expect(groupByPlace(rooms).map(({ name, rooms }) => [name, rooms.length])).toEqual([
    ['Tầng 2', 2],
    ['Tầng 3', 1],
    ['Tầng 10', 1],
    [null, 1],
  ]);
});

import { expect, test } from 'vitest';
import type { MyMeeting } from '../src/features/booking/booking-api';
import { dayText, mondayOf, piecesOn } from '../src/features/meetings/week';

const meeting = (id: string, start: string, end: string): MyMeeting => ({
  id,
  title: id,
  startAt: new Date(`${start}:00+07:00`).toISOString(),
  endAt: new Date(`${end}:00+07:00`).toISOString(),
  state: 'UPCOMING',
  room: { id: 'room', name: 'Hoa Cúc', location: null },
  organizer: { id: 'an', fullName: 'An' },
  myResponse: null,
  checkIn: {
    opensAt: '2026-12-01T00:00:00.000Z',
    deadline: '2026-12-01T00:25:00.000Z',
    checkedInAt: null,
    checkedOutAt: null,
    releasedAt: null,
  },
});
const parts = (date: string, meetings: MyMeeting[]) =>
  piecesOn(date, meetings).map(({ meeting: { id }, from, to }) => [id, from, to]);

test('a week starts on Monday, also across years', () => {
  expect(mondayOf('2026-12-28')).toBe('2026-12-28');
  expect(mondayOf('2027-01-01')).toBe('2026-12-28');
  expect(mondayOf('2027-01-03')).toBe('2026-12-28');
  expect(mondayOf('2027-01-04')).toBe('2027-01-04');
});

test('TC-3-81 a meeting past midnight is on both days, one that ends at midnight is not', () => {
  const night = meeting('night', '2027-01-03T22:00', '2027-01-04T01:00');
  const evening = meeting('evening', '2027-01-03T20:00', '2027-01-04T00:00');
  expect(parts('2027-01-02', [evening, night])).toEqual([]);
  expect(parts('2027-01-03', [evening, night])).toEqual([
    ['evening', 1200, 1440],
    ['night', 1320, 1440],
  ]);
  expect(parts('2027-01-04', [evening, night])).toEqual([['night', 0, 60]]);
});

test('meetings at the same time stand side by side, the others use the whole width', () => {
  const places = piecesOn('2027-01-04', [
    meeting('long', '2027-01-04T09:00', '2027-01-04T12:00'),
    meeting('first', '2027-01-04T09:30', '2027-01-04T10:00'),
    meeting('second', '2027-01-04T10:00', '2027-01-04T11:00'),
    meeting('alone', '2027-01-04T12:00', '2027-01-04T13:00'),
  ]).map(({ meeting: { id }, lane, lanes }) => [id, lane, lanes]);
  expect(places).toEqual([
    ['long', 0, 2],
    ['first', 1, 2],
    ['second', 1, 2],
    ['alone', 0, 1],
  ]);
});

test('a day is written with its year only when that is another one', () => {
  expect(dayText('2026-12-30', '2026-12-28')).toBe('30/12');
  expect(dayText('2027-01-03', '2026-12-28')).toBe('03/01/2027');
});

test('TC-3-56 a time with seconds is a whole minute in the calendar', () => {
  const odd = meeting('odd', '2027-01-04T10:14', '2027-01-04T11:14');
  odd.startAt = '2027-01-04T03:14:42.351Z';
  odd.endAt = '2027-01-04T04:14:42.351Z';
  expect(parts('2027-01-04', [odd])).toEqual([['odd', 614, 674]]);
});

test('TC-3-95 a short meeting is drawn as half an hour, and the next one stands beside it', () => {
  const places = piecesOn('2027-01-04', [
    meeting('short', '2027-01-04T09:00', '2027-01-04T09:15'),
    meeting('next', '2027-01-04T09:15', '2027-01-04T10:00'),
    meeting('half', '2027-01-04T14:00', '2027-01-04T14:30'),
    meeting('after', '2027-01-04T14:30', '2027-01-04T15:00'),
  ]).map(({ meeting: { id }, to, bottom, lane, lanes }) => [id, to, bottom, lane, lanes]);
  expect(places).toEqual([
    ['short', 555, 570, 0, 2],
    ['next', 600, 600, 1, 2],
    ['half', 870, 870, 0, 1],
    ['after', 900, 900, 0, 1],
  ]);
});

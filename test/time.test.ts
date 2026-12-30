import { expect, test } from 'vitest';
import { formatRange, formatWeekday, fromVietnam, toVietnam } from '../src/shared/time';

test('writes the day once, in Vietnam time', () => {
  expect(formatRange('2026-12-29T02:00:00.000Z', '2026-12-29T03:30:00.000Z')).toBe(
    '29/12/2026, 09:00–10:30',
  );
});

test('writes both days when a meeting goes past midnight', () => {
  expect(formatRange('2026-12-29T15:00:00.000Z', '2026-12-29T18:00:00.000Z')).toBe(
    '29/12/2026, 22:00 – 30/12/2026, 01:00',
  );
});

test('reads and writes the Vietnamese day and time of a moment', () => {
  expect(toVietnam(new Date('2026-12-28T17:05:00.000Z'))).toEqual({
    date: '2026-12-29',
    time: '00:05',
  });
  expect(fromVietnam('2026-12-29', '00:15').toISOString()).toBe('2026-12-28T17:15:00.000Z');
});

test('names the weekday', () => {
  expect(formatWeekday('2026-12-29')).toBe('Thứ Ba');
});

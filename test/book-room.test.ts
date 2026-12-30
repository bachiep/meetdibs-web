import { expect, test } from 'vitest';
import { isMeetingUrl } from '../src/features/booking/booking-api';
import { devicesFor, deviceText } from '../src/features/booking/devices';

const projector = { id: 'p', name: 'Máy chiếu' };
const room = (count: number) => ({ equipment: count ? [{ type: 'Máy chiếu', count }] : [] });
const plan = (inRoom: number, count: number, free?: number) =>
  devicesFor(
    room(inRoom),
    [{ typeId: 'p', count }],
    [projector],
    free === undefined ? [] : [{ id: 'p', free }],
  );

test.each([
  [0, 1, 3, 1, 'Lấy thêm 1 máy chiếu'],
  [1, 1, 3, 0, 'Có sẵn máy chiếu'],
  [1, 2, 3, 1, 'Lấy thêm 1 máy chiếu, phòng có sẵn 1'],
  [0, 2, 1, 2, 'Chỉ còn 1 máy chiếu'],
  [2, 1, 0, 0, 'Có sẵn máy chiếu'],
])(
  'TC-3-67 TC-3-68 TC-3-69 the room has %i, %i wanted, %i free: bring %i',
  (inRoom, wanted, free, extra, text) => {
    const [device] = plan(inRoom, wanted, free);
    expect(device!.extra).toBe(extra);
    expect(deviceText(device!)).toBe(text);
  },
);

test('a type nobody asked for is left out, and an unknown number free is not a shortage', () => {
  expect(devicesFor(room(1), [], [projector], [])).toEqual([]);
  expect(deviceText(plan(0, 2)[0]!)).toBe('Lấy thêm 2 máy chiếu');
});

test.each([
  ['https://meet.google.com/abc', true],
  ['http://meet.google.com/abc', false],
  ['https://meet.google.com/a b', false],
  ['https://google.com@evil.test/', false],
  ['meet.google.com', false],
])('TC-3-54 AC-US01-08 %s', (link, isGood) => {
  expect(isMeetingUrl(link)).toBe(isGood);
});

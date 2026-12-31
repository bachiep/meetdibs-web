import { expect, test } from 'vitest';
import { whyFits } from '../src/features/booking/why-fits';

const h = (hours: number, minutes = 0) => hours * 60 + minutes;
const fits = (
  capacity: number,
  people: number,
  busy: [from: number, to: number][] = [],
  more: { time?: string; minutes?: number; builtIn?: number; toBring?: number } = {},
) => {
  const devices = (count = 0) => (count ? [{ type: 'Webcam', count }] : []);
  return whyFits(
    { capacity, busy: busy.map(([start, end]) => ({ start, end })) },
    { time: more.time ?? '10:30', minutes: more.minutes ?? 60, people },
    { builtIn: devices(more.builtIn), toBring: devices(more.toBring) },
  );
};

test('TC-2-125 AC-US26-01 how many seats are left over', () => {
  expect(fits(4, 4)[0]).toBe('Vừa đúng số người');
  expect(fits(8, 5)[0]).toBe('Đủ 5 người, dư 3 chỗ');
});

test('TC-2-125 how long the room stays free after the meeting', () => {
  expect(fits(4, 4, [[h(13), h(14)]])[1]).toBe('Trống tới 13:00, còn dư 1 giờ 30 phút sau giờ họp');
  expect(fits(4, 4, [[h(8), h(9)]])[1]).toBe('Sau giờ này chưa ai đặt');
  expect(fits(4, 4, [[h(11, 30), h(12)]])[1]).toBe('Có người dùng ngay lúc 11:30');
  // Past midnight the next day counts, before that it is not known.
  const night = { time: '23:00', minutes: 120 };
  expect(fits(4, 4, [[h(26), h(27)]], night)[1]).toBe(
    'Trống tới 02:00 hôm sau, còn dư 1 giờ sau giờ họp',
  );
  expect(fits(4, 4, [[h(26), h(27)]])[1]).toBe('Sau giờ này chưa ai đặt');
});

test('TC-2-125 AC-US12-04 which devices are there and which have to be brought', () => {
  expect(fits(4, 4)).toHaveLength(2);
  expect(fits(4, 4, [], { builtIn: 1 })[2]).toBe('Có sẵn webcam');
  expect(fits(4, 4, [], { builtIn: 1, toBring: 1 })[2]).toBe('Lấy thêm 1 webcam');
});

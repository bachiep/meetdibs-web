import { lengthText } from '../../shared/time';
import { countOver1, listDevices, type Availability } from './booking-api';
import { clock, minute, type DayRoom, type Need } from './need';

const DAY = 1440;

/** Why this room is the one to take, in three sentences at most. */
export function whyFits(
  { capacity, busy }: Pick<DayRoom, 'capacity' | 'busy'>,
  { time, minutes, people }: Pick<Need, 'time' | 'minutes' | 'people'>,
  { builtIn, toBring }: Pick<Availability['rooms'][number], 'builtIn' | 'toBring'>,
): string[] {
  const end = minute(time) + minutes;
  // The next day is only loaded for a meeting that goes past midnight.
  const next = busy.find(({ start }) => start >= end && start < (end > DAY ? 2 * DAY : DAY));
  return [
    capacity === people ? 'Vừa đúng số người' : `Đủ ${people} người, dư ${capacity - people} chỗ`,
    !next
      ? 'Sau giờ này chưa ai đặt'
      : next.start === end
        ? `Có người dùng ngay lúc ${clock(end)}`
        : `Trống tới ${clock(next.start)}${next.start >= DAY ? ' hôm sau' : ''}, ` +
          `còn dư ${lengthText(next.start - end)} sau giờ họp`,
    ...(toBring.length > 0
      ? [`Lấy thêm ${listDevices(toBring, (count) => `${count} `)}`]
      : builtIn.length > 0
        ? [`Có sẵn ${listDevices(builtIn, countOver1)}`]
        : []),
  ];
}

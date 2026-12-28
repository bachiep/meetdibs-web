const ZONE = 'Asia/Ho_Chi_Minh';
const day = new Intl.DateTimeFormat('vi-VN', {
  timeZone: ZONE,
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});
const time = new Intl.DateTimeFormat('vi-VN', {
  timeZone: ZONE,
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** For example `29/12/2026, 09:00–10:00`. Always Vietnam time, whatever the device is set to. */
export function formatRange(startAt: string, endAt: string): string {
  const [start, end] = [new Date(startAt), new Date(endAt)];
  const [startDay, endDay] = [day.format(start), day.format(end)];
  return startDay === endDay
    ? `${startDay}, ${time.format(start)}–${time.format(end)}`
    : `${startDay}, ${time.format(start)} – ${endDay}, ${time.format(end)}`;
}

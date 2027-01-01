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

const weekday = new Intl.DateTimeFormat('vi-VN', { timeZone: ZONE, weekday: 'long' });

/** Vietnam is seven hours ahead all year. */
const OFFSET_HOURS = 7;

/** The moment a clock in Vietnam shows this day (`2026-12-29`) and time (`09:15`). */
export const fromVietnam = (date: string, clock: string) =>
  new Date(`${date}T${clock}:00+0${OFFSET_HOURS}:00`);

/** What a calendar and a clock in Vietnam show, in the form that `fromVietnam` reads. */
export function toVietnam(moment: Date): { date: string; time: string } {
  const text = new Date(moment.getTime() + OFFSET_HOURS * 3_600_000).toISOString();
  return { date: text.slice(0, 10), time: text.slice(11, 16) };
}

export const formatWeekday = (date: string) => weekday.format(fromVietnam(date, '12:00'));

/** For example `29/12/2026, 09:00`. */
export const formatMoment = (moment: string) =>
  `${day.format(new Date(moment))}, ${time.format(new Date(moment))}`;

/** For example `29/12/2026, 09:00–10:00`. Always Vietnam time, whatever the device is set to. */
export function formatRange(startAt: string, endAt: string): string {
  const [start, end] = [new Date(startAt), new Date(endAt)];
  const [startDay, endDay] = [day.format(start), day.format(end)];
  return startDay === endDay
    ? `${startDay}, ${time.format(start)}–${time.format(end)}`
    : `${startDay}, ${time.format(start)} – ${endDay}, ${time.format(end)}`;
}

/** For example "1 giờ 5 phút". */
export function lengthText(minutes: number): string {
  const [hours, rest] = [Math.floor(minutes / 60), minutes % 60];
  return [hours > 0 && `${hours} giờ`, (rest > 0 || hours === 0) && `${rest} phút`]
    .filter(Boolean)
    .join(' ');
}

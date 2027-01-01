import { expect, test, type Page } from '@playwright/test';
import { asPage } from './helpers';

export const isPhone = () => test.info().project.name === 'phone';

export const dayAfter = (date: string, days: number) =>
  new Date(Date.parse(date) + days * 86_400_000).toISOString().slice(0, 10);
export const today = () => new Date(Date.now() + 7 * 3_600_000).toISOString().slice(0, 10);
/** A Monday after every day that `book-room.spec.ts` books in the same project. */
export function freeMonday(week: 1 | 2 | 3) {
  const day = dayAfter(today(), (isPhone() ? 39 : 69) + 7 * week);
  return dayAfter(day, -((new Date(day).getUTCDay() + 6) % 7));
}
export const at = (date: string, time: string) =>
  new Date(`${date}T${time}:00+07:00`).toISOString();

export async function read<T>(page: Page, path: string): Promise<T> {
  const answer = await page.request.get('/api/v1' + path, { headers: asPage(page) });
  expect(answer.ok()).toBe(true);
  return (await answer.json()) as T;
}
export async function idOf(page: Page, path: string, name: string) {
  const { items } = await read<{ items: { id: string; name: string }[] }>(page, path);
  return items.find((item) => item.name === name)!.id;
}

/** Books straight through the API, and gives back the id. */
export async function book(
  page: Page,
  title: string,
  startAt: string,
  endAt: string,
  more: { room?: string; meetingUrl?: string; device?: string } = {},
) {
  const { room = 'Hoa Lan', device, meetingUrl } = more;
  const answer = await page.request.post('/api/v1/meetings', {
    headers: asPage(page),
    data: {
      requestKey: crypto.randomUUID(),
      roomId: await idOf(page, '/rooms?pageSize=100', room),
      title,
      startAt,
      endAt,
      expectedAttendees: 2,
      ...(meetingUrl && { meetingUrl }),
      ...(device && {
        equipment: [{ typeId: await idOf(page, '/equipment-types', device), count: 1 }],
      }),
    },
  });
  expect(answer.ok(), await answer.text()).toBe(true);
  return ((await answer.json()) as { id: string }).id;
}

export const minutesFromNow = (minutes: number) =>
  new Date(Date.now() + minutes * 60_000).toISOString();
export const sample = (title: string, startAt: string, endAt: string, more: object = {}) => ({
  id: crypto.randomUUID(),
  title,
  startAt,
  endAt,
  state: 'UPCOMING',
  room: { id: '00000000-0000-7000-8000-000000000001', name: 'Hoa Lan', location: 'Tầng 3' },
  organizer: { id: '00000000-0000-7000-8000-000000000002', fullName: 'Lê Văn Chi' },
  myResponse: 'ACCEPTED',
  participants: [],
  checkIn: {
    opensAt: new Date(Date.parse(startAt) - 10 * 60_000).toISOString(),
    deadline: new Date(Date.parse(startAt) + 15 * 60_000).toISOString(),
    checkedInAt: null,
    checkedOutAt: null,
    releasedAt: null,
  },
  ...more,
});

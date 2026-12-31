import { expect, test, type Page } from '@playwright/test';
import { ADMIN, checkFit, inCompany, ORGANIZER, signIn } from './helpers';
import { at, dayAfter, isPhone, read, sample, today } from './meetings';

/** Only attends meetings. */
const GUEST = 'nv11@meetdibs.test';
const main = (page: Page) => page.getByRole('main');
const floor = (page: Page) => main(page).getByRole('list', { name: 'Phòng ngay lúc này' });
const agenda = (page: Page) => main(page).getByRole('list', { name: 'Lịch hôm nay' });

type Busy = [from: string, to: string][];
const room = (name: string, busy: Busy = [], more: object = {}) => ({
  id: crypto.randomUUID(),
  name,
  location: 'Tầng 2',
  capacity: 6,
  description: null,
  status: 'ACTIVE',
  equipment: [],
  busy: busy.map(([from, to]) => ({
    startAt: at(today(), from),
    endAt: at(today(), to),
    meeting: null,
  })),
  ...more,
});

/** Opens the page at a time of today, with these rooms and meetings. */
async function openAt(
  page: Page,
  time: string,
  { rooms = [room('Hoa Lan')], meetings = [] }: { rooms?: object[]; meetings?: object[] } = {},
) {
  await page.unrouteAll();
  await page.route('**/api/v1/rooms/schedule?*', (route) => route.fulfill({ json: { rooms } }));
  await page.route('**/api/v1/meetings?*', (route) => route.fulfill({ json: { items: meetings } }));
  // The server has the real time, and refuses to look for rooms at an hour that has passed.
  await page.route('**/api/v1/rooms/availability?*', (route) =>
    route.fulfill({ json: { rooms: [], noneBecause: 'BUSY' } }),
  );
  await page.clock.setFixedTime(at(today(), time));
  await page.goto('/');
  await expect(main(page).getByRole('heading', { name: 'Lịch hôm nay' })).toBeVisible();
}

test('TC-3-85 the next meeting says when, where, how many, and what to do', async ({ page }) => {
  await signIn(page, ORGANIZER.email);
  const meeting = sample('Họp nhóm', at(today(), '11:00'), at(today(), '12:00'));
  const card = main(page).getByRole('region', { name: 'Họp nhóm' });
  const show = async (time: string, more: object = {}) => {
    const now = { ...meeting, ...more };
    await openAt(page, time, { meetings: [now] });
    const all = { description: null, equipment: [], meetingUrl: null, version: 1 };
    await page.route(`**/api/v1/meetings/${meeting.id}`, (route) =>
      route.fulfill({ json: { ...now, ...all, expectedAttendees: 4 } }),
    );
    await page.reload();
  };

  await show('10:15');
  await expect(card).toContainText('Còn 45 phút');
  await expect(card).toContainText('11:00 – 12:00');
  await expect(card).toContainText('Hoa Lan, Tầng 3');
  await expect(card).toContainText('4 người dự kiến');
  await expect(card).toContainText('Nhận phòng được từ 10:50');
  await expect(card.getByRole('button')).toHaveCount(0);

  await show('10:50');
  await expect(card).toContainText('Nhận phòng trước 11:15, còn 25 phút');
  await expect(card.getByRole('button', { name: 'Nhận phòng' })).toBeVisible();

  await show('11:20', { state: 'IN_PROGRESS' });
  await expect(card).toContainText('Còn 40 phút là hết giờ');
  await expect(card.getByRole('button', { name: 'Trả phòng' })).toBeVisible();
  await checkFit(page);
});

test('TC-3-86 the floor says of every room whether it is free now', async ({ page }) => {
  await signIn(page, ORGANIZER.email);
  const rooms = [
    room('Hoa Đào', [['13:00', '14:00']]),
    room('Hoa Sen', [['09:30', '11:30']]),
    room('Hoa Mai', [['10:30', '11:00']]),
    room('Hoa Lan', [['09:00', '10:00']]),
    room('Phượng Vỹ', [], { status: 'MAINTENANCE', location: 'Tầng 3' }),
  ];
  await openAt(page, '10:15', { rooms });
  for (const [name, text, isFree] of [
    ['Hoa Đào', 'Trống tới 13:00', true],
    ['Hoa Sen', 'Bận tới 11:30', false],
    ['Hoa Mai', 'Có người đặt 10:30', false],
    ['Hoa Lan', 'Trống tới hết ngày', true],
  ] as const) {
    const link = floor(page).getByRole('link', { name });
    await expect(link).toContainText(text);
    await expect(link.locator('[data-free]')).toHaveCount(isFree ? 1 : 0);
  }
  await expect(page.getByText('2 trên 5 phòng đang sáng đèn')).toBeVisible();
  await expect(main(page).locator('[data-person]')).toHaveCount(0);

  await page.getByRole('button', { name: 'Tầng 3' }).click();
  await expect(floor(page).getByRole('listitem')).toHaveCount(1);
  await expect(floor(page)).toContainText('Đang bảo trì');
  await checkFit(page);
  await floor(page).getByRole('link', { name: 'Phượng Vỹ' }).click();
  await expect(page).toHaveURL(/\/book\/[0-9a-f-]{36}\?.*time=10%3A15&minutes=30&people=2$/);
});

test('TC-3-87 a company with no rooms, one, five in one place, or without places', async ({
  page,
}) => {
  await signIn(page, ADMIN.email);
  const places = main(page).getByRole('group', { name: 'Vị trí' });
  await openAt(page, '10:15', { rooms: [] });
  await expect(page.getByText('Chưa có phòng nào.')).toBeVisible();
  await expect(main(page).getByRole('link', { name: 'Thêm phòng' })).toBeVisible();

  await openAt(page, '10:15');
  await expect(floor(page).getByRole('listitem')).toHaveCount(1);
  await expect(places).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Các phòng sau' })).toHaveCount(0);

  const five = [1, 2, 3, 4, 5].map((n) => room(`Phòng ${n}`, [], { location: null }));
  await openAt(page, '10:15', { rooms: five });
  await expect(places).toHaveCount(0);
  await expect(page.getByText('1–4 trên 5 phòng')).toBeVisible();
  await page.getByRole('button', { name: 'Các phòng sau' }).click();
  await expect(page.getByText('5–5 trên 5 phòng')).toBeVisible();
  await expect(floor(page).getByRole('link')).toHaveText(/Phòng 5/);
  await expect(page.getByRole('button', { name: 'Các phòng sau' })).toBeDisabled();
  await checkFit(page);
});

test('TC-3-88 a gap in the day leads to booking it; who only attends has none', async ({
  page,
  browser,
}) => {
  const meetings = [
    sample('Họp sáng', at(today(), '11:00'), at(today(), '12:00')),
    sample('Họp chiều', at(today(), '13:30'), at(today(), '15:30')),
  ];
  await signIn(page, ORGANIZER.email);
  await openAt(page, '10:15', { meetings });
  await expect(agenda(page).getByRole('listitem')).toHaveCount(5);
  await checkFit(page);
  await agenda(page)
    .getByRole('link', { name: /Trống.*12:00 – 13:30/ })
    .click();
  await expect(page).toHaveURL(
    new RegExp(`/book\\?date=${today()}&time=12%3A00&minutes=60&people=2$`),
  );

  const own = await browser.newPage();
  await signIn(own, GUEST);
  await openAt(own, '10:15', { meetings });
  await expect(agenda(own).getByRole('listitem')).toHaveCount(2);
  await expect(agenda(own)).not.toContainText('Trống');
  await own.close();
});

test('TC-3-99 a meeting past midnight does not hide the one in the morning', async ({ page }) => {
  await signIn(page, ORGANIZER.email);
  const meetings = [
    sample('Họp sớm', at(today(), '09:00'), at(today(), '10:00'), { state: 'ENDED' }),
    sample('Trực đêm', at(today(), '23:00'), at(dayAfter(today(), 1), '01:00')),
  ];
  await openAt(page, '10:15', { meetings });
  const ruler = (await agenda(page).locator('..').boundingBox())!;
  for (const name of ['Họp sớm', 'Trực đêm']) {
    const box = (await agenda(page).getByRole('link', { name }).boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(ruler.x);
    expect(box.x + box.width).toBeLessThanOrEqual(ruler.x + ruler.width + 1);
  }
  await expect(agenda(page)).toContainText('23:00 – 24:00');
});

test('TC-3-98 long names fit, with and without a meeting ahead', async ({ page }) => {
  await signIn(page, ORGANIZER.email);
  const long = 'Mộtcáitênrấtdàikhôngcókhoảngtrắng'.repeat(6);
  const meetings = [sample(long, at(today(), '11:00'), at(today(), '12:00'))];
  const rooms = [room(long.slice(0, 100), [], { location: long.slice(0, 100) }), room('Hoa Lan')];
  for (const width of isPhone() ? [360, 390] : [768, 1000, 1366]) {
    await page.setViewportSize({ width, height: 800 });
    for (const items of [meetings, []]) {
      await openAt(page, '10:15', { rooms, meetings: items });
      await expect(floor(page).getByRole('listitem')).toHaveCount(1);
      await checkFit(page);
    }
  }
});

test('TC-3-90 what cannot be loaded says so, and the rest stays', async ({ page, context }) => {
  await signIn(page, ORGANIZER.email);
  const meetings = [sample('Họp nhóm', at(today(), '11:00'), at(today(), '12:00'))];
  await openAt(page, '10:15', { meetings });
  await page.route('**/api/v1/rooms/schedule?*', (route) =>
    route.fulfill({ status: 500, body: 'oops' }),
  );
  await page.reload();
  await expect(main(page).getByRole('region', { name: 'Họp nhóm' })).toBeVisible();
  const failed = page.getByText('Chưa tải được tình trạng phòng.');
  await expect(failed).toBeVisible();
  await page.route('**/api/v1/rooms/schedule?*', (route) =>
    route.fulfill({ json: { rooms: [room('Hoa Lan')] } }),
  );
  await main(page).getByRole('button', { name: 'Thử lại' }).click();
  await expect(floor(page).getByRole('listitem')).toHaveCount(1);
  await expect(failed).toHaveCount(0);

  await page.unrouteAll();
  await page.route(/\/api\/v1\/(meetings|rooms)/, (route) => route.abort());
  await page.reload();
  await expect(main(page).getByRole('alert')).toHaveCount(1);
  await expect(main(page).getByRole('button', { name: 'Thử lại' })).toHaveCount(1);
  await context.close();
});

test('TC-3-84 it is this time of day in Vietnam, wherever the device is', async ({ browser }) => {
  const context = await browser.newContext({ timezoneId: 'America/New_York' });
  const page = await context.newPage();
  await signIn(page, ORGANIZER.email);
  for (const [time, part] of [
    ['10:59', 'sáng'],
    ['11:00', 'trưa'],
    ['12:59', 'trưa'],
    ['13:00', 'chiều'],
    ['17:59', 'chiều'],
    ['18:00', 'tối'],
  ] as const) {
    await openAt(page, time);
    await expect(page.getByText(`Chào buổi ${part}, Minh Anh`)).toBeVisible();
  }
  await context.close();
});

test('TC-3-86 the floor shows the rooms the system really has', async ({ page }) => {
  await signIn(page, ORGANIZER.email);
  await expect(page).toHaveURL(await inCompany(page, '/'));
  const { rooms } = await read<{ rooms: { name: string }[] }>(
    page,
    `/rooms/schedule?date=${today()}`,
  );
  await expect(page.getByText(`trên ${rooms.length} phòng đang sáng đèn`)).toBeVisible();
  await expect(floor(page).getByRole('link').first()).toBeVisible();
  expect(rooms.length).toBeGreaterThan(0);
  if (isPhone()) await checkFit(page);
});
